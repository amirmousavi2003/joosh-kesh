from django.conf import settings
from rest_framework_simplejwt.authentication import JWTAuthentication


class CookieJWTAuthentication(JWTAuthentication):
    """
    Reads the access token from an httpOnly cookie instead of requiring an
    `Authorization: Bearer <token>` header.

    Why: with httpOnly cookies, JavaScript (and therefore our React app)
    can never read the token to put it in a header — that's the entire
    point of httpOnly (XSS mitigation). So authentication has to happen
    via the cookie the browser auto-attaches to every same-site request.

    We still fall back to the header-based lookup so the DRF browsable
    API, Postman/curl testing with explicit headers, and any future
    non-browser client (e.g. a mobile app) aren't locked out.
    """

    def authenticate(self, request):
        raw_token = request.COOKIES.get(settings.JWT_ACCESS_COOKIE)

        if raw_token is None:
            return super().authenticate(request)

        validated_token = self.get_validated_token(raw_token)
        return self.get_user(validated_token), validated_token
