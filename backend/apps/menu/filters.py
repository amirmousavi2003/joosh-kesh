import django_filters

from .models import MenuItem


class MenuItemFilter(django_filters.FilterSet):
    """
    Supports these query params on GET /api/v1/menu/items/:

      ?category=<slug>          filter by category slug (not PK — friendlier URLs)
      ?is_available=true|false  filter by stock availability
      ?min_price=<int>          filter items with base_price >= value
      ?max_price=<int>          filter items with base_price <= value

    Why slug for category instead of PK?  Slugs are stable, human-readable,
    and don't expose internal IDs.  The React frontend can build a filter
    URL like /menu/?category=hot-drinks without storing any PK.
    """

    category = django_filters.CharFilter(
        field_name="category__slug",
        lookup_expr="exact",
        label="Category slug",
    )
    is_available = django_filters.BooleanFilter(
        field_name="is_available",
        label="Is available",
    )
    min_price = django_filters.NumberFilter(
        field_name="base_price",
        lookup_expr="gte",
        label="Min price (Toman)",
    )
    max_price = django_filters.NumberFilter(
        field_name="base_price",
        lookup_expr="lte",
        label="Max price (Toman)",
    )

    class Meta:
        model = MenuItem
        fields = ["category", "is_available", "min_price", "max_price"]
