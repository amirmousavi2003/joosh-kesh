import uuid

from django.core.exceptions import ValidationError
from django.db import models
from slugify import slugify


def _unique_slug(model_class, base_slug, exclude_pk=None):
    """
    Return a slug that is guaranteed to be unique within `model_class`.

    Strategy: try the base slug first; if taken, append -1, -2, ... until
    we find a free one.  We also exclude the current instance's PK so
    that re-saving an existing object doesn't trip over its own slug.
    """
    slug = base_slug
    counter = 1
    qs = model_class.objects.all()
    if exclude_pk:
        qs = qs.exclude(pk=exclude_pk)
    while qs.filter(slug=slug).exists():
        slug = f"{base_slug}-{counter}"
        counter += 1
    return slug


class Category(models.Model):
    """
    A flat menu category (e.g. نوشیدنی گرم، دسر، ساندویچ).

    Kept flat per product decision — no self-referential FK.
    icon and image are nullable ImageFields added now so the database
    schema never needs a migration when the admin wants to upload them.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=120, unique=True, blank=True, allow_unicode=True)

    # Future-proof: nullable so they're optional until the owner has photography ready.
    icon = models.ImageField(upload_to="categories/icons/", null=True, blank=True)
    image = models.ImageField(upload_to="categories/images/", null=True, blank=True)

    display_order = models.PositiveIntegerField(
        default=0,
        help_text="Categories are sorted by this value ascending (0 = first).",
    )
    is_visible = models.BooleanField(
        default=True,
        help_text="Hidden categories do not appear in the public menu.",
    )

    class Meta:
        verbose_name = "Category"
        verbose_name_plural = "Categories"
        ordering = ["display_order", "name"]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        # Auto-generate slug from Persian/English name on first save only.
        # allow_unicode=False produces ASCII-safe slugs via transliteration
        # e.g. "نوشیدنی گرم" -> "nwshydny-grm"
        if not self.slug:
            base_slug = slugify(self.name, allow_unicode=False) or "category"
            self.slug = _unique_slug(Category, base_slug, exclude_pk=self.pk)
        super().save(*args, **kwargs)


class MenuItem(models.Model):
    """
    A single item on the menu (e.g. لاته، کاپوچینو، کیک شکلاتی).

    base_price: used when the item has no sizes, or as the reference
    price for ordering/display. When sizes exist, base_price should
    equal the cheapest size price; a clean() validator enforces this.

    Two visibility fields with distinct semantics:
      - is_visible   -> owner hides the item entirely (seasonal, prep, etc.)
      - is_available -> item is visible but currently sold out.
                        Shows as a greyed-out card with "موجود نیست".
                        Customers can see it but cannot order it.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,  # forces explicit item migration before category deletion
        related_name="items",
    )
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True, allow_unicode=True)
    description = models.TextField(blank=True)

    # Stored in Toman (integer) -- never float/Decimal for Zarinpal flows.
    # Zarinpal expects integer Tomans; floating-point arithmetic introduces
    # rounding errors that cause payment amount mismatches server-side.
    base_price = models.PositiveIntegerField(help_text="Price in Toman.")

    image = models.ImageField(upload_to="menu/items/", null=True, blank=True)
    is_available = models.BooleanField(
        default=True,
        help_text=(
            "Visible on the menu but shown as sold out when False. "
            "Customers cannot add unavailable items to their cart."
        ),
    )
    is_visible = models.BooleanField(
        default=True,
        help_text="When False, the item is completely hidden from the public menu.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Menu Item"
        verbose_name_plural = "Menu Items"
        ordering = ["category__display_order", "name"]

    def __str__(self):
        return f"{self.name} ({self.category.name})"

    def save(self, *args, **kwargs):
        if not self.slug:
            base_slug = slugify(self.name, allow_unicode=False) or "item"
            self.slug = _unique_slug(MenuItem, base_slug, exclude_pk=self.pk)
        super().save(*args, **kwargs)

    def clean(self):
        """
        If this item has sizes, base_price must equal the cheapest size price.
        Called automatically by Django admin; must be called explicitly in
        serializer.validate() for DRF write endpoints.
        """
        if self.pk:
            sizes = self.sizes.all()
            if sizes.exists():
                min_size_price = sizes.order_by("price").first().price
                if self.base_price != min_size_price:
                    raise ValidationError(
                        {
                            "base_price": (
                                f"وقتی آیتم دارای سایز است، قیمت پایه باید برابر "
                                f"با ارزان‌ترین سایز ({min_size_price} تومان) باشد."
                            )
                        }
                    )


class ItemSize(models.Model):
    """
    A named size variant for a MenuItem with its own price.

    Examples: کوچک / متوسط / بزرگ  or  250ml / 350ml / 500ml

    When an item has no sizes, orders reference the item directly and
    use MenuItem.base_price. When sizes exist, the customer MUST pick
    a size — the OrderItem FK in Phase 3 will point here to capture
    the exact variant ordered.
    """

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    item = models.ForeignKey(
        MenuItem,
        on_delete=models.CASCADE,  # sizes are meaningless without their parent item
        related_name="sizes",
    )
    name = models.CharField(max_length=50)
    price = models.PositiveIntegerField(help_text="Price in Toman.")
    is_available = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        verbose_name = "Item Size"
        verbose_name_plural = "Item Sizes"
        ordering = ["display_order", "price"]
        unique_together = [("item", "name")]  # prevents duplicate "Large" on same item

    def __str__(self):
        return f"{self.item.name} - {self.name} ({self.price:,} Toman)"
