from django.urls import path

from .views import CheckoutSummaryView, AvailableCouponsView


urlpatterns = [
    path("summary/",CheckoutSummaryView.as_view(),name="checkout-summary"),
    path("coupons/", AvailableCouponsView.as_view(), name="checkout-available-coupons"),
    ]