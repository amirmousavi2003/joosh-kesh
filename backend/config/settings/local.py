from .base import *  # noqa: F401,F403
from .base import env

DEBUG = True

ALLOWED_HOSTS = ["*"]

INSTALLED_APPS += [  # noqa: F405
    "django_extensions",
]

# The frontend dev server (Vite) origin. Must be listed explicitly —
# CORS_ALLOW_CREDENTIALS only works with explicit origins, never with "*".
CORS_ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
CORS_ALLOW_CREDENTIALS = True  # required: lets the browser send/receive our auth cookies cross-origin

CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels_redis.core.RedisChannelLayer",
        "CONFIG": {"hosts": [env("REDIS_URL", default="redis://redis:6379")]},
    }
}

# Relaxed for local HTTP-only development. Browsers (and curl) silently
# drop cookies marked Secure when the connection isn't HTTPS, so these
# MUST be False locally or auth will appear to "randomly" fail.
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False

EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

# Allow Vite dev server origin through Django's CSRF referer check.
CSRF_TRUSTED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
