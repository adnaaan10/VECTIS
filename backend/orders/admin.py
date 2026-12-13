from django.contrib import admin
from .models import Order, OrderItem, OrderAddress, CouponRedemption,Payment



@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "order_number",
        "user",
        "order_status",
        "payment_method",
        "payment_status",
        "created_at",
    ]

    readonly_fields = ["id"]


admin.site.register(OrderItem)
admin.site.register(OrderAddress)
admin.site.register(CouponRedemption)
admin.site.register(Payment)