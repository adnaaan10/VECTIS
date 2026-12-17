from django.urls import path

from .views import AdminDashboardSummaryView

urlpatterns = [
    path("", AdminDashboardSummaryView.as_view(), name="admin-dashboard-summary"),
]
