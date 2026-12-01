from django.urls import path

from wishlist.views import WishlistView, WishlistItemView

urlpatterns = [
    path("", WishlistView.as_view(), name="wishlist-detail"),
    path("items/", WishlistItemView.as_view(), name="wishlist-item-list"),
    path("items/<uuid:item_id>/",WishlistItemView.as_view(),name="wishlist-item-detail"),
]