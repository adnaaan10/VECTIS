from django.urls import path

from .views import CheckoutSummaryView


urlpatterns = [
    path("summary/",CheckoutSummaryView.as_view(),name="checkout-summary"),
    
    
    ]