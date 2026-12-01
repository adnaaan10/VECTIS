import api from "../api";

const BASE_URL = "/cart/";

const getCart = async () => {
    const response = await api.get(BASE_URL);
    return response.data;
};

const addCartItem = async (variantId, quantity = 1) => {
    const response = await api.post(`${BASE_URL}items/`, {
        variant_id: variantId,
        quantity,
    });

    return response.data;
};

const updateCartItem = async (itemId, quantity) => {
    const response = await api.patch(
        `${BASE_URL}items/${itemId}/`,
        { quantity }
    );

    return response.data;
};

const removeCartItem = async (itemId) => {
    const response = await api.delete(
        `${BASE_URL}items/${itemId}/`
    );

    return response.data;
};

const clearCart = async () => {
    const response = await api.delete(BASE_URL);
    return response.data;
};

const validateCart = async () => {
    const response = await api.get(`${BASE_URL}validate/`);
    return response.data;
};

const cartService = {
    getCart,
    addCartItem,
    updateCartItem,
    removeCartItem,
    clearCart,
    validateCart,
};

export default cartService;
