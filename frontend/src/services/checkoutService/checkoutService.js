import api from "../api";

const BASE_URL = "/checkout/";

const getCheckoutSummary = async (addressId, couponCode = null) => {
    const payload = {
        address_id: addressId,
    };

    if (couponCode) {
        payload.coupon_code = couponCode;
    }

    const response = await api.post(
        `${BASE_URL}summary/`,
        payload
    );

    return response.data;
};

const getAvailableCoupons = async ({ signal } = {}) => {
    const response = await api.get(
        `${BASE_URL}coupons/`,
        { signal }
    );

    return response.data;
};

const checkoutService = {
    getCheckoutSummary,
    getAvailableCoupons,
};

export default checkoutService;
