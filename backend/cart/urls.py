from django.urls import path
from .views import CartView,CartItemView,CartValidationView

urlpatterns = [
    path("", CartView.as_view(), name="cart-detail"),
    path("validate/",CartValidationView.as_view(),name="cart-validation"),
    
    path("items/", CartItemView.as_view(), name="cart-item-list"),
    path("items/<uuid:item_id>/",CartItemView.as_view(),name="cart-item-detail"),
]