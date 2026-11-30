from rest_framework.routers import DefaultRouter
from .views import (ProductViewSet,
                    ProductCategoryViewSet,
                    ProductColourViewSet,
                    ProductColourImageViewSet,
                    ProductVariantViewSet,
                    PublicProductViewSet,
                    )

router = DefaultRouter()

router.register(
    "admin/products",
    ProductViewSet,
    basename="admin-product"
)

router.register(
    "admin/product-categories",
    ProductCategoryViewSet,
    basename="admin-product-category"
)

router.register(
    "admin/product-colours",
    ProductColourViewSet,
    basename="admin-product-colour"
)


router.register(
    "admin/product-colour-images",
    ProductColourImageViewSet,
    basename="admin-product-colour-image",
)


router.register(
    "admin/product-variants",
    ProductVariantViewSet,
    basename="admin-product-variant",
)

router.register(
    "products",
    PublicProductViewSet,
    basename="public-product"
)

urlpatterns = router.urls
