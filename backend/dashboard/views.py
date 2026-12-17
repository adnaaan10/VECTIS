from rest_framework import status
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import AdminDashboardSerializer
from .services import get_admin_dashboard_summary


class AdminDashboardSummaryView(APIView):
    """Read-only admin endpoint returning operational dashboard metrics."""

    permission_classes = [IsAdminUser]

    def get(self, request):
        data = get_admin_dashboard_summary()
        serializer = AdminDashboardSerializer(data)
        return Response(serializer.data, status=status.HTTP_200_OK)
