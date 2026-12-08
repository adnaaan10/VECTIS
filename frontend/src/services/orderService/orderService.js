import api from "../api";

const BASE_URL = "/orders/";

const createOrder = async (
    addressId,
    couponCode = null,
    paymentMethod = "COD"
) => {
    const payload = {
        address_id: addressId,
        payment_method: paymentMethod,
    };

    if (couponCode) {
        payload.coupon_code = couponCode;
    }

    const response = await api.post(BASE_URL, payload);
    return response.data;
};

const orderService = {
    createOrder,
};

export default orderService;
