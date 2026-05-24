from django.contrib import admin
from django.utils.html import format_html

from .models import Category, ItemSize, MenuItem


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = [
        "name",
        "slug",
        "display_order",
        "is_visible",
        "item_count",
        "thumbnail",
    ]
    list_filter = ["is_visible"]
    search_fields = ["name", "slug"]
    list_editable = ["display_order", "is_visible"]
    readonly_fields = ["slug"]
    ordering = ["display_order", "name"]

    @admin.display(description="Items")
    def item_count(self, obj):
        return obj.items.count()

    @admin.display(description="Icon")
    def thumbnail(self, obj):
        if obj.icon:
            return format_html('<img src="{}" height="30" />', obj.icon.url)
        return "—"


class ItemSizeInline(admin.TabularInline):
    """
    Inline editor for sizes on the MenuItem change page.
    Lets the admin create/edit/delete all sizes in one form.
    """

    model = ItemSize
    extra = 1  # show one blank row by default
    fields = ["name", "price", "is_available", "display_order"]
    ordering = ["display_order", "price"]


@admin.register(MenuItem)
class MenuItemAdmin(admin.ModelAdmin):
    list_display = [
        "name",
        "category",
        "base_price_display",
        "is_available",
        "is_visible",
        "size_count",
        "thumbnail",
        "updated_at",
    ]
    list_filter = ["category", "is_available", "is_visible"]
    search_fields = ["name", "description", "slug"]
    list_editable = ["is_available", "is_visible"]
    readonly_fields = ["slug", "created_at", "updated_at"]
    ordering = ["category__display_order", "name"]
    inlines = [ItemSizeInline]

    fieldsets = (
        (None, {
            "fields": ("category", "name", "slug", "description"),
        }),
        ("Pricing", {
            "fields": ("base_price",),
            "description": (
                "When sizes are defined below, base_price must equal the "
                "cheapest size price. The inline table below is the source "
                "of truth for per-size pricing."
            ),
        }),
        ("Media", {
            "fields": ("image",),
        }),
        ("Visibility", {
            "fields": ("is_available", "is_visible"),
        }),
        ("Timestamps", {
            "fields": ("created_at", "updated_at"),
            "classes": ("collapse",),
        }),
    )

    @admin.display(description="Price (Toman)", ordering="base_price")
    def base_price_display(self, obj):
        return f"{obj.base_price:,}"

    @admin.display(description="Sizes")
    def size_count(self, obj):
        count = obj.sizes.count()
        return count if count else "—"

    @admin.display(description="Image")
    def thumbnail(self, obj):
        if obj.image:
            return format_html('<img src="{}" height="40" />', obj.image.url)
        return "—"


@admin.register(ItemSize)
class ItemSizeAdmin(admin.ModelAdmin):
    """
    Standalone ItemSize admin — useful for bulk edits across all items.
    Most size management happens via the inline on MenuItem.
    """

    list_display = ["item", "name", "price", "is_available", "display_order"]
    list_filter = ["is_available", "item__category"]
    search_fields = ["item__name", "name"]
    list_editable = ["price", "is_available", "display_order"]
    ordering = ["item__name", "display_order"]
