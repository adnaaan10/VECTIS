import api from "../api";

const ORDER_ADMIN_BASE = "/orders/admin/";

export const getAdminOrders = ({
    search = "",
    orderStatus = "ALL",
    paymentStatus = "ALL",
    ordering = "-created_at",
    page = 1,
    pageSize = 10,
    signal,
} = {}) => {
    const params = {
        page,
        page_size: pageSize,
    };

    if (search.trim()) params.search = search.trim();
    if (orderStatus && orderStatus !== "ALL") params.order_status = orderStatus;
    if (paymentStatus && paymentStatus !== "ALL") {
        params.payment_status = paymentStatus;
    }
    if (ordering) params.ordering = ordering;

    return api.get(ORDER_ADMIN_BASE, { params, signal });
};

export const getAdminOrderDetails = (orderId, { signal } = {}) => {
    return api.get(`${ORDER_ADMIN_BASE}${orderId}/`, { signal });
};

export const updateAdminOrderStatus = (orderId, payload, { signal } = {}) => {
    return api.patch(`${ORDER_ADMIN_BASE}${orderId}/status/`, payload, {
        signal,
    });
};

const ORDER_RETURN_ADMIN_BASE = "/orders/admin/returns/";

export const getAdminReturnRequests = ({
    search = "",
    status = "ALL",
    ordering = "-created_at",
    page = 1,
    pageSize = 10,
    signal,
} = {}) => {
    const params = {
        page,
        page_size: pageSize,
    };

    if (search.trim()) params.search = search.trim();
    if (status && status !== "ALL") params.status = status;
    if (ordering) params.ordering = ordering;

    return api.get(ORDER_RETURN_ADMIN_BASE, { params, signal });
};

export const getAdminReturnDetails = (returnId, { signal } = {}) => {
    return api.get(`${ORDER_RETURN_ADMIN_BASE}${returnId}/`, { signal });
};

export const updateAdminReturnStatus = (returnId, payload) => {
    return api.patch(`${ORDER_RETURN_ADMIN_BASE}${returnId}/status/`, payload);
};

export const completeAdminReturnRequest = (returnId) => {
    return api.post(`${ORDER_RETURN_ADMIN_BASE}${returnId}/complete/`);
};
