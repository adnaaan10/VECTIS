from rest_framework.routers import DefaultRouter
from .views import CouponAdminViewSet

router = DefaultRouter()

router.register(
    "admin",
    CouponAdminViewSet,
    basename="admin-coupons"
)

urlpatterns = router.urls