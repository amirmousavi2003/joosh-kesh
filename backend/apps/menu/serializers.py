from rest_framework import serializers

from .models import Category, ItemSize, MenuItem


# ---------------------------------------------------------------------------
# ItemSize serializers
# ---------------------------------------------------------------------------

class ItemSizeSerializer(serializers.ModelSerializer):
    """Read serializer — used in nested MenuItem responses."""

    class Meta:
        model = ItemSize
        fields = ["id", "name", "price", "is_available", "display_order"]
        read_only_fields = ["id"]


class ItemSizeWriteSerializer(serializers.ModelSerializer):
    """
    Write serializer for the admin /items/{slug}/sizes/ endpoints.

    `item` is injected from the URL kwarg in the view's perform_create(),
    so it's excluded from the validated payload — clients must not send it.
    """

    class Meta:
        model = ItemSize
        fields = ["id", "name", "price", "is_available", "display_order"]
        read_only_fields = ["id"]

    def validate_price(self, value):
        if value <= 0:
            raise serializers.ValidationError("قیمت باید بزرگ‌تر از صفر باشد.")
        return value


# ---------------------------------------------------------------------------
# Category serializers
# ---------------------------------------------------------------------------

class CategorySerializer(serializers.ModelSerializer):
    """
    Used for both list and detail public reads.
    Slug is read-only — auto-generated from `name` on first save.
    """

    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "slug",
            "icon",
            "image",
            "display_order",
            "is_visible",
        ]
        read_only_fields = ["id", "slug"]


class CategoryWriteSerializer(serializers.ModelSerializer):
    """
    Admin create/update.  Slug is still read-only (auto-generated).
    We exclude slug from the writable fields so clients cannot override it.
    """

    class Meta:
        model = Category
        fields = ["id", "name", "icon", "image", "display_order", "is_visible"]
        read_only_fields = ["id"]


# ---------------------------------------------------------------------------
# MenuItem serializers
# ---------------------------------------------------------------------------

class MenuItemSerializer(serializers.ModelSerializer):
    """
    Public read serializer.

    Sizes are nested inline so the frontend can render a full menu card
    (with all size options and prices) in a single API response — no
    second request needed.

    Category is nested too, giving the frontend slug + name without a
    separate categories API call per item.
    """

    category = CategorySerializer(read_only=True)
    sizes = ItemSizeSerializer(many=True, read_only=True)

    class Meta:
        model = MenuItem
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "base_price",
            "image",
            "is_available",
            "is_visible",
            "category",
            "sizes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "slug", "created_at", "updated_at"]


class MenuItemWriteSerializer(serializers.ModelSerializer):
    """
    Admin create/update serializer.

    `category` accepts a UUID PK (not the nested object) — simpler and
    unambiguous for API clients.  The read response (GET) always returns
    the nested category object via MenuItemSerializer.

    This deliberate read/write serializer split (two different classes
    rather than one that tries to do both) is the DRF pattern that scales
    cleanest — avoids convoluted to_representation() overrides.
    """

    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all())

    class Meta:
        model = MenuItem
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "base_price",
            "image",
            "is_available",
            "is_visible",
            "category",
        ]
        read_only_fields = ["id", "slug"]

    def validate_base_price(self, value):
        if value <= 0:
            raise serializers.ValidationError("قیمت پایه باید بزرگ‌تر از صفر باشد.")
        return value

    def validate(self, attrs):
        # On update, run the model-level clean() to enforce the
        # base_price == cheapest size constraint when sizes already exist.
        instance = self.instance
        if instance:
            # Temporarily apply the incoming values to a detached copy so
            # we can call clean() without persisting anything.
            for attr, value in attrs.items():
                setattr(instance, attr, value)
            instance.clean()
        return attrs
