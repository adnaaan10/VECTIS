from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Wallet, WalletTransaction
from .pagination import WalletTransactionPagination
from .serializers import WalletSerializer, WalletTransactionSerializer
from .services import get_or_create_wallet


class WalletView(APIView):
    """Retrieve (or lazily provision) the authenticated user's wallet."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        wallet = get_or_create_wallet(request.user)
        serializer = WalletSerializer(wallet)
        return Response(serializer.data, status=status.HTTP_200_OK)


class WalletTransactionListView(ListAPIView):
    """List paginated wallet transactions for the authenticated customer."""

    serializer_class = WalletTransactionSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = WalletTransactionPagination

    def get_queryset(self):
        wallet = Wallet.objects.filter(user=self.request.user).first()
        if wallet is None:
            return WalletTransaction.objects.none()

        return (
            WalletTransaction.objects
            .filter(wallet=wallet)
            .order_by("-created_at", "-id")
        )
