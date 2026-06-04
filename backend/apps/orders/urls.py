from django.urls import path

from .views import (
    CartItemCreateView,
    CartItemUpdateDeleteView,
    CartView,
    CheckoutView,
    OrderDetailView,
    OrderListView,
    OrderStatusUpdateView,
)

urlpatterns = [
    # Cart
    path("cart/", CartView.as_view(), name="cart"),
    path("cart/items/", CartItemCreateView.as_view(), name="cart-item-create"),
    path("cart/items/<uuid:item_id>/", CartItemUpdateDeleteView.as_view(), name="cart-item-detail"),

    # Checkout
    path("checkout/", CheckoutView.as_view(), name="checkout"),

    # Orders
    path("", OrderListView.as_view(), name="order-list"),
    path("<int:order_number>/", OrderDetailView.as_view(), name="order-detail"),
    path("<int:order_number>/status/", OrderStatusUpdateView.as_view(), name="order-status-update"),
]
