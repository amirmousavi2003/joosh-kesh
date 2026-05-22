from django.urls import path

from .views import (
    CategoryListCreateView,
    CategoryRetrieveUpdateDestroyView,
    ItemSizeListCreateView,
    ItemSizeRetrieveUpdateDestroyView,
    MenuItemListCreateView,
    MenuItemRetrieveUpdateDestroyView,
)

urlpatterns = [
    # --- Categories ---
    path(
        "categories/",
        CategoryListCreateView.as_view(),
        name="category-list-create",
    ),
    path(
        "categories/<slug:slug>/",
        CategoryRetrieveUpdateDestroyView.as_view(),
        name="category-detail",
    ),

    # --- Menu Items ---
    path(
        "items/",
        MenuItemListCreateView.as_view(),
        name="menuitem-list-create",
    ),
    path(
        "items/<slug:slug>/",
        MenuItemRetrieveUpdateDestroyView.as_view(),
        name="menuitem-detail",
    ),

    # --- Sizes (nested under items) ---
    # Pattern: /api/v1/menu/items/{item_slug}/sizes/
    # Nesting makes the parent-child ownership explicit in the URL itself —
    # a client can never accidentally create a size on the wrong item.
    path(
        "items/<slug:item_slug>/sizes/",
        ItemSizeListCreateView.as_view(),
        name="itemsize-list-create",
    ),
    path(
        "items/<slug:item_slug>/sizes/<uuid:id>/",
        ItemSizeRetrieveUpdateDestroyView.as_view(),
        name="itemsize-detail",
    ),
]
