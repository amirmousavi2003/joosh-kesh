"""
Shared DRF permission classes used across every app in the project.

Centralised here so we never have the same permission logic defined in
menu/, orders/, inventory/, etc. separately.  If this file grows beyond
permissions (e.g. shared mixins, pagination classes) it becomes the
natural home for those too.
"""

from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsAdminRole(BasePermission):
    """
    Allow access only to users whose `role` field equals 'admin'.

    Deliberately does NOT rely on Django's `is_superuser` or `is_staff`
    flags, because those exist solely to gate the Django /admin/ site.
    Our application-level admin (React admin panel) is controlled by
    `user.role` — keeping the two permission layers completely separate.
    """

    message = "فقط مدیران سیستم به این بخش دسترسی دارند."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "admin"
        )


class IsStaffOrAdmin(BasePermission):
    """
    Allow access to users with role 'staff' OR 'admin'.

    Used for the Kitchen Display System (KDS) and staff dashboard —
    staff can read and update order states, but cannot manage menu items
    or access analytics (those are IsAdminRole-only).
    """

    message = "فقط کارکنان و مدیران سیستم به این بخش دسترسی دارند."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role in ("staff", "admin")
        )


class IsAdminOrReadOnly(BasePermission):
    """
    Public read (no authentication), admin-only write.

    The pattern used throughout the menu app: anyone can browse the menu,
    only admins can create/update/delete items or categories.
    """

    message = "فقط مدیران سیستم می‌توانند تغییرات ایجاد کنند."

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == "admin"
        )
