from django.urls import path
from rest_framework.routers import DefaultRouter
from .views import BrandViewSet,CategoryViewSet,SizeViewSet,PublicBrandViewSet,PublicCategoryViewSet


router = DefaultRouter()

router.register("admin/brands",BrandViewSet,basename="admin-brand")
router.register("admin/categories",CategoryViewSet,basename="admin-category")
router.register("admin/sizes",SizeViewSet,basename="admin-size")


router.register("brands",PublicBrandViewSet,basename="public-brand")
router.register("categories",PublicCategoryViewSet,basename="public-category")

urlpatterns = router.urls