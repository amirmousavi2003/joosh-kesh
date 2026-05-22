from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, status
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.generics import get_object_or_404
from rest_framework.response import Response

from apps.core.permissions import IsAdminOrReadOnly, IsAdminRole

from .filters import MenuItemFilter
from .models import Category, ItemSize, MenuItem
from .serializers import (
    CategorySerializer,
    CategoryWriteSerializer,
    ItemSizeSerializer,
    ItemSizeWriteSerializer,
    MenuItemSerializer,
    MenuItemWriteSerializer,
)


# ---------------------------------------------------------------------------
# Category views
# ---------------------------------------------------------------------------

class CategoryListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/v1/menu/categories/   — public, returns visible categories only
    POST /api/v1/menu/categories/   — admin only, creates a new category
    """

    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [OrderingFilter]
    ordering_fields = ["display_order", "name"]
    ordering = ["display_order"]

    def get_queryset(self):
        # Admin sees everything; public sees only visible categories.
        if self.request.user.is_authenticated and self.request.user.role == "admin":
            return Category.objects.all()
        return Category.objects.filter(is_visible=True)

    def get_serializer_class(self):
        # Read requests get the full serializer (includes slug, icon, image).
        # Write requests get the write serializer (slug excluded — auto-generated).
        if self.request.method == "GET":
            return CategorySerializer
        return CategoryWriteSerializer


class CategoryRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/v1/menu/categories/{slug}/  — public
    PATCH  /api/v1/menu/categories/{slug}/  — admin only
    DELETE /api/v1/menu/categories/{slug}/  — admin only
                                              (blocked by DB if items exist — PROTECT FK)
    """

    permission_classes = [IsAdminOrReadOnly]
    lookup_field = "slug"

    def get_queryset(self):
        if self.request.user.is_authenticated and self.request.user.role == "admin":
            return Category.objects.all()
        return Category.objects.filter(is_visible=True)

    def get_serializer_class(self):
        if self.request.method == "GET":
            return CategorySerializer
        return CategoryWriteSerializer

    def update(self, request, *args, **kwargs):
        # Force PATCH-only updates — PUT (full replacement) is intentionally
        # not supported to prevent accidental slug/image overwrites.
        kwargs["partial"] = True
        return super().update(request, *args, **kwargs)


# ---------------------------------------------------------------------------
# MenuItem views
# ---------------------------------------------------------------------------

class MenuItemListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/v1/menu/items/  — public
      Supports: ?category=<slug>, ?search=<name/desc>, ?is_available=true,
                ?min_price=<int>, ?max_price=<int>,
                ?ordering=base_price|-base_price|name|-name

    POST /api/v1/menu/items/  — admin only
    """

    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_class = MenuItemFilter
    search_fields = ["name", "description"]  # powers ?search=
    ordering_fields = ["base_price", "name", "created_at"]
    ordering = ["category__display_order", "name"]  # default sort

    def get_queryset(self):
        qs = MenuItem.objects.select_related("category").prefetch_related("sizes")
        if self.request.user.is_authenticated and self.request.user.role == "admin":
            return qs
        # Public: only visible items regardless of availability.
        # is_available=False items are still returned (greyed-out UX)
        # but is_visible=False items are completely hidden.
        return qs.filter(is_visible=True)

    def get_serializer_class(self):
        if self.request.method == "GET":
            return MenuItemSerializer
        return MenuItemWriteSerializer


class MenuItemRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/v1/menu/items/{slug}/  — public
    PATCH  /api/v1/menu/items/{slug}/  — admin only
    DELETE /api/v1/menu/items/{slug}/  — admin only (cascades to sizes)
    """

    permission_classes = [IsAdminOrReadOnly]
    lookup_field = "slug"

    def get_queryset(self):
        qs = MenuItem.objects.select_related("category").prefetch_related("sizes")
        if self.request.user.is_authenticated and self.request.user.role == "admin":
            return qs
        return qs.filter(is_visible=True)

    def get_serializer_class(self):
        if self.request.method == "GET":
            return MenuItemSerializer
        return MenuItemWriteSerializer

    def update(self, request, *args, **kwargs):
        kwargs["partial"] = True
        return super().update(request, *args, **kwargs)


# ---------------------------------------------------------------------------
# ItemSize views (nested under items)
# ---------------------------------------------------------------------------

class ItemSizeListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/v1/menu/items/{item_slug}/sizes/  — public
    POST /api/v1/menu/items/{item_slug}/sizes/  — admin only
    """

    permission_classes = [IsAdminOrReadOnly]

    def _get_item(self):
        """
        Resolve the parent MenuItem from the URL kwarg.
        The visibility filter mirrors the parent item views — admins see
        all items, public only sees visible ones.
        """
        qs = MenuItem.objects.all()
        if not (self.request.user.is_authenticated and self.request.user.role == "admin"):
            qs = qs.filter(is_visible=True)
        return get_object_or_404(qs, slug=self.kwargs["item_slug"])

    def get_queryset(self):
        item = self._get_item()
        return ItemSize.objects.filter(item=item)

    def get_serializer_class(self):
        if self.request.method == "GET":
            return ItemSizeSerializer
        return ItemSizeWriteSerializer

    def perform_create(self, serializer):
        # Inject the parent item from the URL — client never sends item PK.
        item = self._get_item()
        serializer.save(item=item)


class ItemSizeRetrieveUpdateDestroyView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/v1/menu/items/{item_slug}/sizes/{id}/  — public
    PATCH  /api/v1/menu/items/{item_slug}/sizes/{id}/  — admin only
    DELETE /api/v1/menu/items/{item_slug}/sizes/{id}/  — admin only
    """

    permission_classes = [IsAdminOrReadOnly]
    lookup_field = "id"

    def get_queryset(self):
        item_qs = MenuItem.objects.all()
        if not (self.request.user.is_authenticated and self.request.user.role == "admin"):
            item_qs = item_qs.filter(is_visible=True)
        item = get_object_or_404(item_qs, slug=self.kwargs["item_slug"])
        return ItemSize.objects.filter(item=item)

    def get_serializer_class(self):
        if self.request.method == "GET":
            return ItemSizeSerializer
        return ItemSizeWriteSerializer

    def update(self, request, *args, **kwargs):
        kwargs["partial"] = True
        return super().update(request, *args, **kwargs)
