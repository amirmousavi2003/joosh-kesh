from django.db import transaction
from django.db.models import Max
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsStaffOrAdmin

from .models import Cart, CartItem, Order, OrderItem
from .serializers import (
    CartItemQuantitySerializer,
    CartItemWriteSerializer,
    CartSerializer,
    CheckoutSerializer,
    OrderSerializer,
    OrderStatusUpdateSerializer,
)
from .utils import resolve_cart, set_cart_cookie


# ---------------------------------------------------------------------------
# Cart mixin
# ---------------------------------------------------------------------------

class CartCookieMixin:
    """
    Transparently handles the guest cart session cookie.

    Views that subclass this mixin call self.get_cart() instead of
    resolve_cart() directly. The mixin stores any new session key and
    injects the Set-Cookie header into the outgoing response via
    finalize_response() — individual action methods never touch cookies.

    Why finalize_response() instead of each method setting the cookie?
    finalize_response() is the last hook before DRF serializes the
    response — it's guaranteed to run even if the view raises an
    exception that DRF catches and converts to an error response.
    """

    _new_session_key = None

    def get_cart(self):
        cart, new_key = resolve_cart(self.request)
        self._new_session_key = new_key
        return cart

    def finalize_response(self, request, response, *args, **kwargs):
        response = super().finalize_response(request, response, *args, **kwargs)
        if self._new_session_key:
            set_cart_cookie(response, self._new_session_key)
        return response


# ---------------------------------------------------------------------------
# Cart views
# ---------------------------------------------------------------------------

class CartView(CartCookieMixin, APIView):
    """
    GET    /api/v1/orders/cart/   — retrieve current cart (create if needed)
    DELETE /api/v1/orders/cart/   — clear all items (cart itself is kept)
    """

    permission_classes = [AllowAny]

    def get(self, request):
        cart = self.get_cart()
        # prefetch_related prevents N+1 when CartItemReadSerializer
        # accesses menu_item and size on each cart item.
        cart_qs = Cart.objects.prefetch_related(
            "items__menu_item", "items__size"
        ).get(pk=cart.pk)
        serializer = CartSerializer(cart_qs)
        return Response(serializer.data)

    def delete(self, request):
        cart = self.get_cart()
        cart.items.all().delete()
        return Response({"detail": "سبد خرید پاک شد."}, status=status.HTTP_204_NO_CONTENT)


class CartItemCreateView(CartCookieMixin, APIView):
    """
    POST /api/v1/orders/cart/items/

    Add an item to the cart. If the same item+size combination already
    exists, the quantity is incremented rather than creating a duplicate
    row — this is the "increment" behavior confirmed in Phase 3 Q3.
    """

    permission_classes = [AllowAny]

    def post(self, request):
        cart = self.get_cart()
        serializer = CartItemWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        menu_item = serializer.validated_data["menu_item"]
        size = serializer.validated_data["size"]
        quantity = serializer.validated_data["quantity"]
        note = serializer.validated_data.get("note", "")

        # Increment if duplicate — DB-safe because we're looking up by
        # cart + item + size (the unique constraint pair).
        if size:
            cart_item = CartItem.objects.filter(
                cart=cart, menu_item=menu_item, size=size
            ).first()
        else:
            cart_item = CartItem.objects.filter(
                cart=cart, menu_item=menu_item, size__isnull=True
            ).first()

        if cart_item:
            cart_item.quantity += quantity
            # Update note only if a new one is provided — preserves the
            # existing note if the customer just bumps quantity.
            if note:
                cart_item.note = note
            cart_item.save(update_fields=["quantity", "note"])
        else:
            cart_item = CartItem.objects.create(
                cart=cart,
                menu_item=menu_item,
                size=size,
                quantity=quantity,
                note=note,
            )

        # Return the full cart so the frontend doesn't need a second GET.
        cart_qs = Cart.objects.prefetch_related(
            "items__menu_item", "items__size"
        ).get(pk=cart.pk)
        return Response(CartSerializer(cart_qs).data, status=status.HTTP_200_OK)


class CartItemUpdateDeleteView(CartCookieMixin, APIView):
    """
    PATCH  /api/v1/orders/cart/items/{id}/  — update quantity
    DELETE /api/v1/orders/cart/items/{id}/  — remove item
    """

    permission_classes = [AllowAny]

    def _get_cart_item(self, request, item_id):
        cart = self.get_cart()
        return get_object_or_404(CartItem, id=item_id, cart=cart)

    def patch(self, request, item_id):
        cart_item = self._get_cart_item(request, item_id)
        serializer = CartItemQuantitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        cart_item.quantity = serializer.validated_data["quantity"]
        cart_item.save(update_fields=["quantity"])
        cart_qs = Cart.objects.prefetch_related(
            "items__menu_item", "items__size"
        ).get(pk=cart_item.cart.pk)
        return Response(CartSerializer(cart_qs).data)

    def delete(self, request, item_id):
        cart_item = self._get_cart_item(request, item_id)
        cart_pk = cart_item.cart.pk
        cart_item.delete()
        cart_qs = Cart.objects.prefetch_related(
            "items__menu_item", "items__size"
        ).get(pk=cart_pk)
        return Response(CartSerializer(cart_qs).data)


# ---------------------------------------------------------------------------
# Checkout view
# ---------------------------------------------------------------------------

class CheckoutView(CartCookieMixin, APIView):
    """
    POST /api/v1/orders/checkout/

    Converts the current cart into a confirmed Order inside a single
    atomic database transaction. This is where the race-condition
    prevention (select_for_update) lives.

    Full flow inside the transaction:
      1. Lock cart items at the DB row level (select_for_update).
      2. Validate cart is non-empty.
      3. Validate each item is still available.
      4. Snapshot prices + build OrderItem data.
      5. Compute total_amount.
      6. Generate next order_number (MAX + 1, inside the lock).
      7. Create Order.
      8. Bulk-create OrderItems.
      9. Delete CartItems (cart row is kept for future use).
    """

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = CheckoutSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        cart = self.get_cart()

        with transaction.atomic():
            # Step 1 — acquire row-level locks on all CartItems.
            #
            # Why select_for_update() here?
            # Without it, two concurrent checkout requests for the same
            # cart could both read the same items, both pass validation,
            # and both create duplicate orders. The lock forces them to
            # queue: Request B blocks here until Request A's transaction
            # commits, then B re-reads the now-empty cart and gets a
            # "cart is empty" error — the correct behaviour.
            cart_items = (
                CartItem.objects
                .select_for_update()
                .filter(cart=cart)
                .select_related("menu_item", "size")
            )

            # Step 2 — non-empty guard
            if not cart_items.exists():
                return Response(
                    {"detail": "سبد خرید شما خالی است."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Steps 3–5 — validate availability, snapshot prices
            unavailable = []
            order_items_data = []
            total = 0

            for cart_item in cart_items:
                item = cart_item.menu_item
                size = cart_item.size

                if not item.is_visible or not item.is_available:
                    unavailable.append(
                        f"«{item.name}» دیگر در منو موجود نیست."
                    )
                    continue

                if size and not size.is_available:
                    unavailable.append(
                        f"سایز «{size.name}» برای «{item.name}» موجود نیست."
                    )
                    continue

                # Snapshot the price that will be charged — immutable from here.
                unit_price = size.price if size else item.base_price
                total += unit_price * cart_item.quantity

                order_items_data.append(
                    OrderItem(
                        menu_item=item,
                        size=size,
                        item_name=item.name,           # snapshot
                        size_name=size.name if size else "",  # snapshot
                        unit_price=unit_price,         # snapshot
                        quantity=cart_item.quantity,
                        note=cart_item.note,
                    )
                )

            if unavailable:
                return Response(
                    {"detail": "بعضی آیتم‌ها موجود نیستند.", "items": unavailable},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Step 6 — generate order_number safely inside the transaction.
            #
            # MAX + 1 is safe here because:
            #   a) We're inside atomic() so the INSERT and the MAX are
            #      in the same transaction.
            #   b) The unique constraint on order_number is the last line
            #      of defence if two concurrent checkouts somehow race past
            #      this point — Django will surface an IntegrityError.
            #
            # For high-throughput systems, a PostgreSQL SEQUENCE would be
            # the correct tool. For a coffee shop (<1000 orders/day) this
            # is perfectly safe.
            last_num = Order.objects.aggregate(
                max_num=Max("order_number")
            )["max_num"]
            next_number = (last_num or 1000) + 1

            # Step 7 — create the Order
            order = Order.objects.create(
                order_number=next_number,
                user=request.user if request.user.is_authenticated else None,
                guest_name=data.get("guest_name", ""),
                guest_phone=data.get("guest_phone", ""),
                table_number=data.get("table_number"),
                note=data.get("note", ""),
                status=Order.Status.PENDING,
                total_amount=total,
            )

            # Step 8 — bulk-create order items (single INSERT statement)
            for oi in order_items_data:
                oi.order = order
            OrderItem.objects.bulk_create(order_items_data)

            # Step 9 — clear cart items (not the cart itself)
            cart_items.delete()

        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)


# ---------------------------------------------------------------------------
# Order views
# ---------------------------------------------------------------------------

class OrderListView(generics.ListAPIView):
    """
    GET /api/v1/orders/

    Authenticated customers see only their own orders.
    Staff / Admin see all orders (filterable by status via ?status=).
    Guests cannot list orders — they have no persistent identity.
    """

    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs = Order.objects.prefetch_related("items").select_related("user")

        if user.role in (user.Role.STAFF, user.Role.ADMIN):
            # Staff/admin can also filter by status: ?status=preparing
            status_filter = self.request.query_params.get("status")
            if status_filter:
                qs = qs.filter(status=status_filter)
            return qs

        # Customers see only their own orders
        return qs.filter(user=user)


class OrderDetailView(generics.RetrieveAPIView):
    """
    GET /api/v1/orders/{order_number}/

    Customers can only retrieve their own orders (404 if they try another's).
    Staff / Admin can retrieve any order.
    """

    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]
    lookup_field = "order_number"

    def get_queryset(self):
        user = self.request.user
        qs = Order.objects.prefetch_related("items").select_related("user")
        if user.role in (user.Role.STAFF, user.Role.ADMIN):
            return qs
        return qs.filter(user=user)


class OrderStatusUpdateView(APIView):
    """
    PATCH /api/v1/orders/{order_number}/status/

    Staff / Admin only. Validates the requested status transition against
    Order.VALID_TRANSITIONS before committing — invalid transitions return
    a descriptive 400 error naming the disallowed pair.

    This endpoint will also be the WebSocket broadcast trigger in Phase 6
    (KDS): after saving, we'll send a Channels group message so every
    connected KDS screen updates in real time.
    """

    permission_classes = [IsStaffOrAdmin]

    def patch(self, request, order_number):
        order = get_object_or_404(Order, order_number=order_number)
        serializer = OrderStatusUpdateSerializer(
            instance=order, data=request.data
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        # Reload with prefetch for a complete response
        order.refresh_from_db()
        return Response(OrderSerializer(order).data)
