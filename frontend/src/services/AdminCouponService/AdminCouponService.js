import api from "../api"

const COUPON_BASE = "/coupons/admin/";

export const getCoupons = ({
    search = "",
    page = 1,
    ordering = "",
    isDeleted = false,
} = {}) =>{

    const params = {page}

    if (search.trim()) params.search = search.trim();
    if (ordering) params.ordering = ordering;
    if (isDeleted) params.is_deleted = true;

    return api.get(COUPON_BASE,{params});

}


export const createCoupon = (couponData)=>{
    return api.post(COUPON_BASE,couponData)
}


export const updateCoupon = (couponId,couponData)=>{
    return api.patch(`${COUPON_BASE}${couponId}/`,couponData)
}

export const updateCouponStatus = (couponId, isActive) =>{
    return api.patch(`${COUPON_BASE}${couponId}/status/`, {
        is_active: isActive,
    });
}
    

export const couponDelete = (couponId)=>{
    return api.patch(`${COUPON_BASE}${couponId}/delete/`);
}