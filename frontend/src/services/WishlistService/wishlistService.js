import api from "../api";

const BASE_URL = "/wishlist/";

const getWishlist = async () => {
    const response = await api.get(BASE_URL);
    return response.data;
};

const addWishlistItem = async (productId) => {
    const response = await api.post(`${BASE_URL}items/`, {
        product_id: productId,
    });
    return response.data;
};

const removeWishlistItem = async (itemId) => {
    const response = await api.delete(
        `${BASE_URL}items/${itemId}/`
    );
    return response.data;
};

const wishlistService = {
    getWishlist,
    addWishlistItem,
    removeWishlistItem,
};

export default wishlistService;