from django.urls import path
from .views import (
    ListCreateOrderView,
    AdminOrderListView,
    AdminOrderDetailView,
    OrderStatusUpdateView,
    CancelOrderItemView,
    CancelOrderView,
    CreateReturnRequestView,
    CustomerReturnRequestListView,
    MyOrderDetailView,
    DownloadOrderInvoiceView,
    VerifyRazorpayPaymentView,
    RetryRazorpayPaymentView,
    RazorpayPaymentFailureView)

urlpatterns = [
    path("", ListCreateOrderView.as_view(), name="create-order"),
    path("admin/", AdminOrderListView.as_view(), name="admin-order-list"),
    path("admin/<uuid:order_id>/", AdminOrderDetailView.as_view(), name="admin-order-detail"),
    path("admin/<uuid:order_id>/status/",OrderStatusUpdateView.as_view(),name="update-order-status"),
    path("<uuid:order_id>/items/<uuid:item_id>/cancel/",CancelOrderItemView.as_view(),name="cancel-order-item"),
    path("<uuid:order_id>/items/<uuid:item_id>/return/", CreateReturnRequestView.as_view(), name="create-return-request"),
    path("<uuid:order_id>/cancel/",CancelOrderView.as_view(),name="cancel-order"),
    path("<uuid:order_id>/verify-payment/",VerifyRazorpayPaymentView.as_view(),name="verify-razorpay-payment"),
    path("<uuid:order_id>/retry-payment/",RetryRazorpayPaymentView.as_view(),name="retry-razorpay-payment"),
    path("<uuid:order_id>/payment-failed/",RazorpayPaymentFailureView.as_view(),name="razorpay-payment-failed"),
    path("<uuid:order_id>/invoice/", DownloadOrderInvoiceView.as_view(), name="download-order-invoice"),
    path("returns/", CustomerReturnRequestListView.as_view(), name="return-request-list"),
    path("<uuid:order_id>/", MyOrderDetailView.as_view(), name="order-detail"),
]