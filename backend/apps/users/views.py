from django.conf import settings
from django.contrib.auth import authenticate
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import LoginSerializer, RegisterSerializer, UserPublicSerializer


def _cookie_kwargs():
    """
    Shared cookie attributes for both access & refresh cookies.

    - httponly=True: JavaScript cannot read these cookies at all — the
      core XSS mitigation that motivated this whole approach.
    - secure=(not DEBUG): only sent over HTTPS in production. Off locally
      because plain http://localhost has no TLS, and browsers/curl will
      silently drop Secure cookies over an insecure connection.
    - samesite="Lax": cookies are still sent on normal top-level
      navigation/GET, but blocked on cross-site POSTs from third-party
      pages — a baseline CSRF mitigation that pairs with (but does not
      replace) Django's CSRF token, which we'll wire up alongside React.
    """
    return dict(
        httponly=True,
        secure=not settings.DEBUG,
        samesite="Lax",
        path="/",
    )


class RegisterView(generics.CreateAPIView):
    """
    POST /api/v1/auth/register/
    Customer self-registration. Deliberately does NOT log the user in or
    set any cookies — registration and login are kept as two explicit
    steps so there's never ambiguity about session state right after
    signup (and this leaves room to insert OTP/phone verification between
    the two steps later without changing this endpoint's contract).
    """

    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]


class LoginView(APIView):
    """
    POST /api/v1/auth/login/
    Body: {phone_number, password}
    On success: sets access_token & refresh_token httpOnly cookies and
    returns the public user profile in the body (never the raw tokens —
    those only ever travel as Set-Cookie headers).
    """

    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = authenticate(
            request,
            phone_number=serializer.validated_data["phone_number"],
            password=serializer.validated_data["password"],
        )
        if user is None:
            return Response(
                {"detail": "Invalid phone number or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not user.is_active:
            return Response(
                {"detail": "This account is inactive."},
                status=status.HTTP_403_FORBIDDEN,
            )

        refresh = RefreshToken.for_user(user)
        access = refresh.access_token

        response = Response(UserPublicSerializer(user).data, status=status.HTTP_200_OK)
        response.set_cookie(settings.JWT_ACCESS_COOKIE, str(access), **_cookie_kwargs())
        response.set_cookie(settings.JWT_REFRESH_COOKIE, str(refresh), **_cookie_kwargs())
        return response


class RefreshView(APIView):
    """
    POST /api/v1/auth/refresh/
    Reads the refresh cookie (no request body needed), issues a new
    access token, and re-sets only the access_token cookie. The refresh
    cookie itself is left untouched since ROTATE_REFRESH_TOKENS=False.
    """

    permission_classes = [AllowAny]

    def post(self, request):
        raw_refresh = request.COOKIES.get(settings.JWT_REFRESH_COOKIE)
        if raw_refresh is None:
            return Response(
                {"detail": "Refresh token cookie missing."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            refresh = RefreshToken(raw_refresh)
            access = refresh.access_token
        except TokenError:
            return Response(
                {"detail": "Invalid or expired refresh token."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        response = Response({"detail": "refreshed"}, status=status.HTTP_200_OK)
        response.set_cookie(settings.JWT_ACCESS_COOKIE, str(access), **_cookie_kwargs())
        return response


class LogoutView(APIView):
    """
    POST /api/v1/auth/logout/
    Clears both cookies client-side.

    Important caveat (agreed trade-off, not an oversight): since we are
    NOT using simplejwt's token_blacklist app, the refresh token itself
    remains cryptographically valid server-side until it naturally
    expires — logout only removes the browser's ability to *present* it.
    If "log out of all devices" or immediate server-side revocation is
    ever required, that's the seam where we'd add
    rest_framework_simplejwt.token_blacklist to INSTALLED_APPS.
    """

    permission_classes = [IsAuthenticated]

    def post(self, request):
        response = Response({"detail": "Logged out."}, status=status.HTTP_200_OK)
        response.delete_cookie(settings.JWT_ACCESS_COOKIE, path="/")
        response.delete_cookie(settings.JWT_REFRESH_COOKIE, path="/")
        return response


class MeView(APIView):
    """
    GET /api/v1/auth/me/
    With httpOnly cookies, React has no way to decode the token client-side
    to know who's logged in (or even *if* anyone is logged in) — this
    endpoint is how the frontend bootstraps auth state on app load.
    """

    def get(self, request):
        return Response(UserPublicSerializer(request.user).data)


class CsrfTokenView(APIView):
    """
    GET /api/v1/auth/csrf/

    Public endpoint that does nothing except force Django's CSRF middleware
    to set the csrftoken cookie on the response.  Called once by the React
    app on boot (in App.jsx useEffect) so the cookie exists before the first
    unsafe (POST/PATCH/DELETE) request is made.

    Without this, the very first POST (e.g. login form on a cold page load)
    would be rejected by Django's CSRF middleware because no cookie existed
    yet to supply the X-CSRFToken header from.
    """
    permission_classes = [AllowAny]

    @staticmethod
    def ensure_csrf(request, response):
        from django.middleware.csrf import get_token
        get_token(request)  # forces the cookie to be set
        return response

    def get(self, request):
        response = Response({"detail": "ok"})
        return self.ensure_csrf(request, response)
