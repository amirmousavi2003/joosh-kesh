from django.contrib import admin

from .models import Cart, CartItem, Order, OrderItem


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = [
        "menu_item", "size", "item_name", "size_name",
        "unit_price", "quantity", "note", "subtotal_display",
    ]
    fields = ["item_name", "size_name", "unit_price", "quantity", "subtotal_display", "note"]
    can_delete = False

    @admin.display(description="Subtotal (Toman)")
    def subtotal_display(self, obj):
        return f"{obj.subtotal:,}"


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = [
        "order_number", "customer_name", "customer_phone",
        "table_number", "status", "total_amount_display", "created_at",
    ]
    list_filter = ["status", "created_at"]
    search_fields = [
        "order_number", "user__full_name", "user__phone_number",
        "guest_name", "guest_phone",
    ]
    readonly_fields = [
        "id", "order_number", "user", "guest_name", "guest_phone",
        "total_amount", "created_at", "updated_at",
    ]
    list_select_related = ["user"]
    ordering = ["-created_at"]
    inlines = [OrderItemInline]

    fieldsets = (
        ("Order Info", {"fields": ("id", "order_number", "status", "table_number", "note")}),
        ("Customer", {"fields": ("user", "guest_name", "guest_phone")}),
        ("Financials", {"fields": ("total_amount",)}),
        ("Timestamps", {"fields": ("created_at", "updated_at"), "classes": ("collapse",)}),
    )

    @admin.display(description="Total (Toman)", ordering="total_amount")
    def total_amount_display(self, obj):
        return f"{obj.total_amount:,}"

    def has_add_permission(self, request):
        return False  # Orders are created through checkout API only


class CartItemInline(admin.TabularInline):
    model = CartItem
    extra = 0
    readonly_fields = ["menu_item", "size", "quantity", "note"]
    can_delete = True


@admin.register(Cart)
class CartAdmin(admin.ModelAdmin):
    list_display = ["__str__", "user", "session_key_short", "item_count_display", "updated_at"]
    list_filter = ["created_at"]
    search_fields = ["user__full_name", "user__phone_number", "session_key"]
    readonly_fields = ["id", "created_at", "updated_at"]
    inlines = [CartItemInline]

    @admin.display(description="Session key")
    def session_key_short(self, obj):
        if obj.session_key:
            return f"{obj.session_key[:8]}..."
        return "-"

    @admin.display(description="Items")
    def item_count_display(self, obj):
        return obj.items.count()
