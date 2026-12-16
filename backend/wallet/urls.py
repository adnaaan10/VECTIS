from django.urls import path

from .views import WalletTransactionListView, WalletView

urlpatterns = [
    path("", WalletView.as_view(), name="wallet-detail"),
    path(
        "transactions/",
        WalletTransactionListView.as_view(),
        name="wallet-transaction-list",
    ),
]
