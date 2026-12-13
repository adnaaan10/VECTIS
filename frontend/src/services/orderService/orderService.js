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


// Verify Razorpay payment
const verifyRazorpayPayment = async (orderId, paymentData) => {
    const response = await api.post(
        `${BASE_URL}${orderId}/verify-payment/`,
        paymentData
    );

    return response.data;
};


const markRazorpayPaymentFailed = async (orderId, paymentData) => {
    const response = await api.post(
        `${BASE_URL}${orderId}/payment-failed/`,
        paymentData
    );

    return response.data;
};

// Retry Razorpay payment for an existing order
const retryRazorpayPayment = async (orderId) => {
    const response = await api.post(
        `${BASE_URL}${orderId}/retry-payment/`
    );

    return response.data;
};


// Fetch customer's paginated orders
const getMyOrders = async (page = 1, pageSize = 10) => {
    const response = await api.get(BASE_URL, {
        params: {
            page,
            page_size: pageSize,
        },
    });

    return response.data;
};

// Fetch one order's complete details
const getOrderDetails = async (orderId) => {
    const response = await api.get(`${BASE_URL}${orderId}/`);
    return response.data;
};

// Cancel an entire order
const cancelOrder = async (orderId, cancellationReason = "") => {
    const response = await api.post(
        `${BASE_URL}${orderId}/cancel/`,
        {
            cancellation_reason: cancellationReason,
        }
    );

    return response.data;
};

// Cancel an individual order item
const cancelOrderItem = async (
    orderId,
    itemId,
    cancellationReason = ""
) => {
    const response = await api.post(
        `${BASE_URL}${orderId}/items/${itemId}/cancel/`,
        {
            cancellation_reason: cancellationReason,
        }
    );

    return response.data;
};

const orderService = {
    createOrder,
    verifyRazorpayPayment,
    markRazorpayPaymentFailed,
    retryRazorpayPayment,
    getMyOrders,
    getOrderDetails,
    cancelOrder,
    cancelOrderItem,
};

export default orderService;
