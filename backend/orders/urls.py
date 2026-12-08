from django.urls import path
from .views import ListCreateOrderView, OrderStatusUpdateView,CancelOrderItemView,CancelOrderView,MyOrderDetailView

urlpatterns = [
    path("", ListCreateOrderView.as_view(), name="create-order"),
    path("admin/<uuid:order_id>/status/",OrderStatusUpdateView.as_view(),name="update-order-status"),
    path("<uuid:order_id>/items/<uuid:item_id>/cancel/",CancelOrderItemView.as_view(),name="cancel-order-item"),
    path("<uuid:order_id>/cancel/",CancelOrderView.as_view(),name="cancel-order"),
    path("<uuid:order_id>/", MyOrderDetailView.as_view(), name="order-detail"),
]