from django.contrib import admin
from .models import Product,ProductCategory,ProductColour,ProductColourImage,ProductVariant

# Register your models here.
admin.site.register(Product)
admin.site.register(ProductCategory)
admin.site.register(ProductColour)
admin.site.register(ProductColourImage)
admin.site.register(ProductVariant)