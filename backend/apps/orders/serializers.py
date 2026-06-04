from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.menu.models import ItemSize, MenuItem

from .models import Cart, CartItem, Order, OrderItem

User = get_user_model()


# ---------------------------------------------------------------------------
# Cart serializers
# ---------------------------------------------------------------------------

class CartItemReadSerializer(serializers.ModelSerializer):
    """
    Read-only representation of a single cart line.
    Includes enough item context for the frontend to render
    a full cart row without a second API call.
    """

    item_name = serializers.CharField(source="menu_item.name", read_only=True)
    item_slug = serializers.CharField(source="menu_item.slug", read_only=True)
    item_image = serializers.ImageField(source="menu_item.image", read_only=True)
    item_is_available = serializers.BooleanField(source="menu_item.is_available", read_only=True)
    size_name = serializers.CharField(source="size.name", read_only=True, default=None)
    size_price = serializers.IntegerField(source="size.price", read_only=True, default=None)
    unit_price = serializers.SerializerMethodField()
    subtotal = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = [
            "id", "item_name", "item_slug", "item_image",
            "item_is_available", "size_name", "size_price",
            "unit_price", "quantity", "note", "subtotal",
        ]

    def get_unit_price(self, obj):
        return obj.size.price if obj.size else obj.menu_item.base_price

    def get_subtotal(self, obj):
        price = obj.size.price if obj.size else obj.menu_item.base_price
        return price * obj.quantity


class CartSerializer(serializers.ModelSerializer):
    """Full cart representation including all items and computed totals."""

    items = CartItemReadSerializer(many=True, read_only=True)
    total_amount = serializers.SerializerMethodField()
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ["id", "items", "total_amount", "item_count"]

    def get_total_amount(self, obj):
        total = 0
        for item in obj.items.select_related("menu_item", "size").all():
            price = item.size.price if item.size else item.menu_item.base_price
            total += price * item.quantity
        return total

    def get_item_count(self, obj):
        return sum(i.quantity for i in obj.items.all())


class CartItemWriteSerializer(serializers.Serializer):
    """
    Payload for POST /cart/items/ — add item to cart.

    Uses menu_item slug (not UUID) because that is what the menu list
    API exposes. The serializer resolves the MenuItem in validate().
    """

    menu_item_slug = serializers.SlugField()
    size_id = serializers.UUIDField(required=False, allow_null=True)
    quantity = serializers.IntegerField(min_value=1, default=1)
    note = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs):
        slug = attrs.get("menu_item_slug")
        size_id = attrs.get("size_id")

        try:
            menu_item = (
                MenuItem.objects
                .prefetch_related("sizes")
                .get(slug=slug, is_visible=True)
            )
        except MenuItem.DoesNotExist:
            raise serializers.ValidationError(
                {"menu_item_slug": "آیتم مورد نظر یافت نشد یا در منو موجود نیست."}
            )

        if not menu_item.is_available:
            raise serializers.ValidationError(
                {"menu_item_slug": f"«{menu_item.name}» در حال حاضر موجود نیست."}
            )

        available_sizes = menu_item.sizes.filter(is_available=True)
        has_sizes = available_sizes.exists()

        if has_sizes and not size_id:
            raise serializers.ValidationError(
                {"size_id": "این آیتم دارای سایز است. لطفاً یک سایز انتخاب کنید."}
            )

        size = None
        if size_id:
            try:
                size = available_sizes.get(id=size_id)
            except ItemSize.DoesNotExist:
                raise serializers.ValidationError(
                    {"size_id": "سایز انتخابی معتبر نیست یا موجود نمی‌باشد."}
                )

        attrs["menu_item"] = menu_item
        attrs["size"] = size
        return attrs


class CartItemQuantitySerializer(serializers.Serializer):
    """Payload for PATCH /cart/items/{id}/ — update quantity only."""

    quantity = serializers.IntegerField(min_value=1)


# ---------------------------------------------------------------------------
# Checkout serializer
# ---------------------------------------------------------------------------

class CheckoutSerializer(serializers.Serializer):
    """
    Payload for POST /checkout/.

    guest_name and guest_phone are conditionally required:
      Authenticated users:   fields are ignored.
      Unauthenticated users: both are required (cross-field validate()).
    """

    guest_name = serializers.CharField(max_length=150, required=False, allow_blank=True, default="")
    guest_phone = serializers.CharField(max_length=11, required=False, allow_blank=True, default="")
    table_number = serializers.IntegerField(required=False, allow_null=True, min_value=1)
    note = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs):
        request = self.context.get("request")
        if not request.user.is_authenticated:
            if not attrs.get("guest_name", "").strip():
                raise serializers.ValidationError(
                    {"guest_name": "نام مشتری برای سفارش مهمان الزامی است."}
                )
            if not attrs.get("guest_phone", "").strip():
                raise serializers.ValidationError(
                    {"guest_phone": "شماره تماس برای سفارش مهمان الزامی است."}
                )
        return attrs


# ---------------------------------------------------------------------------
# Order serializers
# ---------------------------------------------------------------------------

class OrderItemSerializer(serializers.ModelSerializer):
    """Read-only order line — uses price/name snapshots, not live menu data."""

    subtotal = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id", "item_name", "size_name",
            "unit_price", "quantity", "note", "subtotal",
        ]

    def get_subtotal(self, obj):
        return obj.unit_price * obj.quantity


class OrderSerializer(serializers.ModelSerializer):
    """Full order representation for list and detail endpoints."""

    items = OrderItemSerializer(many=True, read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    customer_name = serializers.CharField(read_only=True)
    customer_phone = serializers.CharField(read_only=True)

    class Meta:
        model = Order
        fields = [
            "id", "order_number", "status", "status_display",
            "customer_name", "customer_phone", "table_number",
            "note", "total_amount", "items", "created_at", "updated_at",
        ]


class OrderStatusUpdateSerializer(serializers.Serializer):
    """
    Payload for PATCH /orders/{order_number}/status/.

    Validates the requested transition against Order.VALID_TRANSITIONS
    before saving. The error message names the invalid pair explicitly
    so the KDS UI can display a meaningful message, not a generic 400.
    """

    status = serializers.ChoiceField(choices=Order.Status.choices)

    def validate_status(self, value):
        order = self.instance
        if not order.can_transition_to(value):
            current_label = order.get_status_display()
            target_label = dict(Order.Status.choices).get(value, value)
            raise serializers.ValidationError(
                f"انتقال از «{current_label}» به «{target_label}» مجاز نیست."
            )
        return value

    def save(self, **kwargs):
        self.instance.status = self.validated_data["status"]
        self.instance.save(update_fields=["status", "updated_at"])
        return self.instance
