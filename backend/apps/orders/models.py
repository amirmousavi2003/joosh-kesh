import uuid

from django.contrib.auth import get_user_model
from django.core.validators import MinValueValidator
from django.db import models

from apps.menu.models import ItemSize, MenuItem

User = get_user_model()


class Cart(models.Model):
    """
    Server-side cart — persists across page refreshes and devices.

    Authenticated users: identified by OneToOne FK to User.
    Guest users:         identified by a UUID stored in an httpOnly cookie.

    The DB-level CheckConstraint guarantees we never have a cart row that
    belongs to neither (which would be an orphaned, unidentifiable cart).
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    # OneToOne — one active cart per authenticated user at all times.
    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="cart",
    )
    # UUID string set as an httpOnly cookie on the guest's browser.
    session_key = models.CharField(max_length=100, null=True, blank=True, unique=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Cart"
        verbose_name_plural = "Carts"
        constraints = [
            models.CheckConstraint(
                check=(
                    models.Q(user__isnull=False) | models.Q(session_key__isnull=False)
                ),
                name="cart_must_have_user_or_session",
            )
        ]

    def __str__(self):
        if self.user:
            return f"Cart of {self.user.full_name}"
        return f"Guest cart ({str(self.session_key)[:8]}…)"

    @property
    def total_amount(self):
        total = 0
        for item in self.items.select_related("menu_item", "size").all():
            price = item.size.price if item.size else item.menu_item.base_price
            total += price * item.quantity
        return total

    @property
    def item_count(self):
        return sum(item.quantity for item in self.items.all())


class CartItem(models.Model):
    """
    A single line in a cart — ties a MenuItem (and optional size) to a quantity.

    Uniqueness constraint:
      Two UniqueConstraints handle the nullable `size` FK correctly.
      PostgreSQL treats NULL as distinct, so a naive unique_together on
      (cart, menu_item, size) would allow duplicate rows when size IS NULL.
      The two partial constraints below close that gap at the DB level.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name="items")
    menu_item = models.ForeignKey(
        MenuItem,
        on_delete=models.PROTECT,  # block deletion of items that are in active carts
        related_name="cart_items",
    )
    size = models.ForeignKey(
        ItemSize,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="cart_items",
    )
    quantity = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1)])
    # Per-item note that carries through to OrderItem at checkout
    # e.g. "بدون شکر"، "شیر بدون لاکتوز"
    note = models.TextField(blank=True)

    class Meta:
        verbose_name = "Cart Item"
        verbose_name_plural = "Cart Items"
        constraints = [
            # Items without a size (e.g. fixed-price cake slice)
            models.UniqueConstraint(
                fields=["cart", "menu_item"],
                condition=models.Q(size__isnull=True),
                name="unique_cart_item_no_size",
            ),
            # Items with a specific size variant
            models.UniqueConstraint(
                fields=["cart", "menu_item", "size"],
                condition=models.Q(size__isnull=False),
                name="unique_cart_item_with_size",
            ),
        ]

    def __str__(self):
        size_label = f" ({self.size.name})" if self.size else ""
        return f"{self.menu_item.name}{size_label} ×{self.quantity}"

    @property
    def subtotal(self):
        price = self.size.price if self.size else self.menu_item.base_price
        return price * self.quantity


class Order(models.Model):
    """
    A confirmed, paid (or pending payment) customer order.

    order_number:  short sequential integer reference (#1001, #1002…)
                   friendlier than a UUID for staff to reference verbally.
    total_amount:  snapshotted at checkout — never recomputed from live
                   item prices afterward, because:
                   1. Zarinpal payment request needs an exact immutable amount.
                   2. Menu price changes must not retroactively alter history.

    State machine (enforced at API level via can_transition_to()):

        PENDING ──(payment callback)──► PREPARING ──(staff)──► READY ──(staff)──► COMPLETED
           │                                │
           └─────────(staff)───────────────┴──► CANCELLED
    """

    class Status(models.TextChoices):
        PENDING = "pending", "در انتظار پرداخت"
        PREPARING = "preparing", "در حال آماده‌سازی"
        READY = "ready", "آماده تحویل"
        COMPLETED = "completed", "تحویل داده شده"
        CANCELLED = "cancelled", "لغو شده"

    # key = current status, value = list of reachable next statuses
    VALID_TRANSITIONS = {
        Status.PENDING: [Status.PREPARING, Status.CANCELLED],
        Status.PREPARING: [Status.READY, Status.CANCELLED],
        Status.READY: [Status.COMPLETED],
        Status.COMPLETED: [],
        Status.CANCELLED: [],
    }

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order_number = models.PositiveIntegerField(unique=True, db_index=True)

    # Authenticated customer — null for guest orders.
    # SET_NULL: deleting a user account preserves their order history.
    user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="orders",
    )

    # Guest fields — required when user is null.
    guest_name = models.CharField(max_length=150, blank=True)
    guest_phone = models.CharField(max_length=11, blank=True)

    table_number = models.PositiveIntegerField(null=True, blank=True)
    note = models.TextField(blank=True)

    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    # Toman, integer — snapshotted at checkout, never recomputed.
    total_amount = models.PositiveIntegerField(help_text="Total in Toman, snapshotted at checkout.")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Order"
        verbose_name_plural = "Orders"
        ordering = ["-created_at"]

    def __str__(self):
        customer = self.user.full_name if self.user else self.guest_name
        return f"Order #{self.order_number} — {customer} ({self.get_status_display()})"

    @property
    def customer_name(self):
        return self.user.full_name if self.user else self.guest_name

    @property
    def customer_phone(self):
        return self.user.phone_number if self.user else self.guest_phone

    def can_transition_to(self, new_status):
        """Returns True if moving to new_status is a valid transition from current status."""
        return new_status in self.VALID_TRANSITIONS.get(self.status, [])


class OrderItem(models.Model):
    """
    An immutable snapshot of one line in an Order.

    Why SET_NULL on menu_item / size FKs:
      The owner may later delete or rename menu items. SET_NULL preserves
      the order row while item_name / unit_price snapshots remain intact —
      the analytics app queries these snapshots, not the live menu.

    Why store item_name / size_name / unit_price as fields:
      Pure FKs would silently reflect price changes and renames. A snapshot
      is the only way to answer "what did this customer actually pay and for
      what?" months later — critical for accounting and dispute resolution.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")

    menu_item = models.ForeignKey(
        MenuItem,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
    )
    size = models.ForeignKey(
        ItemSize,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_items",
    )

    # Immutable snapshots — written once at checkout, never updated.
    item_name = models.CharField(max_length=200)
    size_name = models.CharField(max_length=50, blank=True)
    unit_price = models.PositiveIntegerField(help_text="Price in Toman at time of order.")
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    note = models.TextField(blank=True)

    class Meta:
        verbose_name = "Order Item"
        verbose_name_plural = "Order Items"

    def __str__(self):
        size_label = f" ({self.size_name})" if self.size_name else ""
        return f"{self.item_name}{size_label} ×{self.quantity}"

    @property
    def subtotal(self):
        return self.unit_price * self.quantity
