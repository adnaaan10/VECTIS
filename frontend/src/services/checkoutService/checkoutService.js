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

const checkoutService = {
    getCheckoutSummary,
};

export default checkoutService;
