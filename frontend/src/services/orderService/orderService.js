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

// Fetch customer's paginated return requests
const getMyReturnRequests = async (page = 1, pageSize = 10) => {
    const response = await api.get(`${BASE_URL}returns/`, {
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

// Submit a return request for an eligible delivered order item
const submitReturnRequest = async (orderId, itemId, reason, image = null) => {
    const trimmedReason = typeof reason === "string" ? reason.trim() : "";

    if (image) {
        const formData = new FormData();
        formData.append("reason", trimmedReason);
        formData.append("image", image);

        const response = await api.post(
            `${BASE_URL}${orderId}/items/${itemId}/return/`,
            formData
        );

        return response.data;
    }

    const response = await api.post(
        `${BASE_URL}${orderId}/items/${itemId}/return/`,
        {
            reason: trimmedReason,
        }
    );

    return response.data;
};

// Extract download filename safely from Content-Disposition header
const extractInvoiceFilename = (headers, fallbackFilename) => {
    const disposition =
        headers?.["content-disposition"] ||
        headers?.["Content-Disposition"];

    if (typeof disposition !== "string" || !disposition.trim()) {
        return fallbackFilename;
    }

    let extractedName = "";

    const utf8Match = disposition.match(/filename\*\s*=\s*(?:[^']*')?[^']*'([^;\n]+)/i);
    if (utf8Match?.[1]) {
        const rawValue = utf8Match[1].replace(/^["']|["']$/g, "").trim();
        try {
            extractedName = decodeURIComponent(rawValue);
        } catch {
            extractedName = rawValue;
        }
    }

    if (!extractedName) {
        const quotedMatch = disposition.match(/filename\s*=\s*"([^"\n]+)"/i);
        const unquotedMatch = disposition.match(/filename\s*=\s*([^;\n]+)/i);
        const candidate = quotedMatch?.[1] || unquotedMatch?.[1] || "";
        extractedName = candidate.replace(/^["']|["']$/g, "").trim();
    }

    const sanitizedName = extractedName.split(/[/\\]/).pop()?.trim();
    return sanitizedName || fallbackFilename;
};

// Download an order invoice PDF as a Blob
const downloadOrderInvoice = async (orderId, fallbackOrderNumber = "") => {
    const response = await api.get(`${BASE_URL}${orderId}/invoice/`, {
        responseType: "blob",
    });

    const defaultFilename = fallbackOrderNumber
        ? `INV-${fallbackOrderNumber}.pdf`
        : `invoice-${orderId}.pdf`;

    return {
        blob: response.data,
        filename: extractInvoiceFilename(response.headers, defaultFilename),
    };
};

const orderService = {
    createOrder,
    verifyRazorpayPayment,
    markRazorpayPaymentFailed,
    retryRazorpayPayment,
    getMyOrders,
    getMyReturnRequests,
    getOrderDetails,
    cancelOrder,
    cancelOrderItem,
    submitReturnRequest,
    downloadOrderInvoice,
};

export default orderService;
