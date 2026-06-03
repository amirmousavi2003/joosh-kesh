"""
Data migration: seed the OrderCounter singleton row (pk=1, last_number=1000).

This row must exist before any checkout can succeed, because CheckoutView
does OrderCounter.objects.select_for_update().get(pk=1) inside the atomic
transaction block.  Without this migration, the first checkout would raise
OrderCounter.DoesNotExist and crash.

Why a data migration instead of get_or_create in the view?
  - get_or_create is not safe under concurrent load (two simultaneous first
    checkouts could both hit DoesNotExist and both try to insert pk=1 —
    one would succeed, the other would raise IntegrityError).
  - A migration runs once, before the app ever handles requests.
  - The counter row is infrastructure, not user data — it belongs here.
"""

from django.db import migrations


def seed_order_counter(apps, schema_editor):
    OrderCounter = apps.get_model("orders", "OrderCounter")
    OrderCounter.objects.get_or_create(pk=1, defaults={"last_number": 1000})


def unseed_order_counter(apps, schema_editor):
    """Reverse: remove the counter row (used if migration is rolled back)."""
    OrderCounter = apps.get_model("orders", "OrderCounter")
    OrderCounter.objects.filter(pk=1).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("orders", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_order_counter, reverse_code=unseed_order_counter),
    ]
