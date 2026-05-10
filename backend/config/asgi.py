import os

from django.core.asgi import get_asgi_application

os.environ.setdefault(
    "DJANGO_SETTINGS_MODULE",
    os.environ.get("DJANGO_SETTINGS_MODULE", "config.settings.local"),
)

# NOTE: This is intentionally the plain Django ASGI app for now.
# When we build the real-time KDS/Staff Dashboard phase, we'll wrap this
# in channels.routing.ProtocolTypeRouter to add a WebSocket URLRouter
# alongside this existing HTTP application. No need to pull in Channels
# routing machinery before we actually have a consumer to route to.
application = get_asgi_application()
