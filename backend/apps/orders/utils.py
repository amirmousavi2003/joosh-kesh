"""
Cart resolution utilities.

Kept separate from views so the same logic can be reused in checkout,
cart reads, and any future cart-aware endpoint without duplicating the
authenticated-vs-guest branching logic.
"""

import uuid

from django.conf import settings

from .models import Cart

CART_SESSION_COOKIE = getattr(settings, "CART_SESSION_COOKIE", "cart_session_id")


def resolve_cart(request):
    """
    Locate (or create) the cart for the current request.

    Returns (cart, new_session_key_or_None).

    new_session_key is non-None only when a brand-new guest cart was just
    created and the caller must set the cookie in the outgoing response.
    The caller is responsible for calling set_cart_cookie() — this function
    is intentionally side-effect-free (no touching of the response object).

    Logic:
      Authenticated user → get_or_create by user FK.
      Guest with cookie  → look up by session_key; create new if not found
                           (handles the edge case of a stale/expired cookie).
      Guest without cookie → create new cart + new session key.
    """
    if request.user.is_authenticated:
        cart, _ = Cart.objects.get_or_create(user=request.user)
        return cart, None

    session_key = request.COOKIES.get(CART_SESSION_COOKIE)
    if session_key:
        cart = Cart.objects.filter(session_key=session_key).first()
        if cart:
            return cart, None

    # Brand new guest — generate a UUID session key and create the cart.
    new_key = str(uuid.uuid4())
    cart = Cart.objects.create(session_key=new_key)
    return cart, new_key


def set_cart_cookie(response, session_key):
    """
    Attach the cart session cookie to an outgoing response.

    httpOnly + SameSite=Lax mirrors the JWT cookie policy:
      - httpOnly: JS cannot read it (XSS mitigation).
      - SameSite=Lax: sent on top-level navigation but blocked on
        cross-site POST (baseline CSRF mitigation without token).
      - 30-day max_age: cart survives across browser sessions so a
        customer doesn't lose a half-filled cart if they close the tab.
    """
    response.set_cookie(
        CART_SESSION_COOKIE,
        session_key,
        httponly=True,
        secure=not settings.DEBUG,
        samesite="Lax",
        path="/",
        max_age=60 * 60 * 24 * 30,  # 30 days
    )
    return response
