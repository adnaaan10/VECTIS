from rest_framework import serializers


class DashboardSummaryMetricsSerializer(serializers.Serializer):
    """Read-only serializer for top-level admin dashboard KPIs."""

    total_revenue = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
    )
    total_orders = serializers.IntegerField(read_only=True)
    total_customers = serializers.IntegerField(read_only=True)
    total_products = serializers.IntegerField(read_only=True)
    low_stock_count = serializers.IntegerField(read_only=True)


class SalesOverviewPointSerializer(serializers.Serializer):
    """Read-only serializer for a single daily bucket in sales_overview."""

    date = serializers.DateField(read_only=True)
    revenue = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
    )
    orders_count = serializers.IntegerField(read_only=True)


class LowStockAlertSerializer(serializers.Serializer):
    """Read-only serializer for a low-stock sellable product variant."""

    variant_id = serializers.UUIDField(source="id", read_only=True)
    sku = serializers.CharField(read_only=True)
    product_id = serializers.UUIDField(
        source="product_colour.product.id",
        read_only=True,
    )
    product_name = serializers.CharField(
        source="product_colour.product.name",
        read_only=True,
    )
    brand_name = serializers.CharField(
        source="product_colour.product.brand.name",
        read_only=True,
    )
    colour_name = serializers.CharField(
        source="product_colour.colour_name",
        read_only=True,
    )
    size_uk = serializers.IntegerField(source="size.size_uk", read_only=True)
    stock_quantity = serializers.IntegerField(read_only=True)
    reserved_quantity = serializers.IntegerField(read_only=True)
    available_stock = serializers.IntegerField(
        source="dashboard_available_stock",
        read_only=True,
    )


class RecentOrderSerializer(serializers.Serializer):
    """Read-only serializer for recent orders displayed on the dashboard."""

    id = serializers.UUIDField(read_only=True)
    order_number = serializers.CharField(read_only=True)
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.EmailField(
        source="user.email",
        read_only=True,
    )
    items_count = serializers.IntegerField(read_only=True)
    total_amount = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        read_only=True,
    )
    payment_method = serializers.CharField(read_only=True)
    payment_status = serializers.CharField(read_only=True)
    order_status = serializers.CharField(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)

    def get_customer_name(self, obj):
        full_name = f"{obj.user.first_name} {obj.user.last_name}".strip()
        return full_name or obj.user.email


class AdminDashboardSerializer(serializers.Serializer):
    """Top-level read-only payload serializer for AdminDashboardSummaryView."""

    summary = DashboardSummaryMetricsSerializer(read_only=True)
    sales_overview = SalesOverviewPointSerializer(many=True, read_only=True)
    low_stock_alerts = LowStockAlertSerializer(many=True, read_only=True)
    recent_orders = RecentOrderSerializer(many=True, read_only=True)
