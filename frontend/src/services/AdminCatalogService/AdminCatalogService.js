
import api from "../api";

// Base endpoints
const BRAND_BASE = "/catalog/admin/brands/";
const CATEGORY_BASE = "/catalog/admin/categories/";
const SIZE_BASE = "/catalog/admin/sizes/";

// -------------------- BRANDS --------------------

export const getBrands = ({
    search = "",
    page = 1,
    ordering = "",
} = {}) => {
    const params = { page };

    if (search.trim()) params.search = search.trim();
    if (ordering) params.ordering = ordering;

    return api.get(BRAND_BASE, { params });
};

export const createBrand = (formData) =>
    api.post(BRAND_BASE, formData);

export const updateBrand = (brandId, formData) =>
    api.patch(`${BRAND_BASE}${brandId}/`, formData);

export const updateBrandStatus = (brandId, isActive) =>
    api.patch(`${BRAND_BASE}${brandId}/status/`, {
        is_active: isActive,
    });

// -------------------- CATEGORIES --------------------

export const getCategories = ({
    search = "",
    page = 1,
    ordering = "",
} = {}) => {
    const params = { page };

    if (search.trim()) params.search = search.trim();
    if (ordering) params.ordering = ordering;

    return api.get(CATEGORY_BASE, { params });
};

export const createCategory = (formData) =>
    api.post(CATEGORY_BASE, formData);

export const updateCategory = (categoryId, formData) =>
    api.patch(`${CATEGORY_BASE}${categoryId}/`, formData);

export const updateCategoryStatus = (categoryId, isActive) =>
    api.patch(`${CATEGORY_BASE}${categoryId}/status/`, {
        is_active: isActive,
    });

// -------------------- SIZES --------------------

export const getSizes = ({
    search = "",
    page = 1,
    ordering = "",
} = {}) => {
    const params = { page };

    if (search.trim()) params.search = search.trim();
    if (ordering) params.ordering = ordering;

    return api.get(SIZE_BASE, { params });
};

export const createSize = (sizeUk) =>
    api.post(SIZE_BASE, { size_uk: sizeUk });

export const updateSize = (sizeId, sizeUk) =>
    api.patch(`${SIZE_BASE}${sizeId}/`, {
        size_uk: sizeUk,
    });

export const updateSizeStatus = (sizeId, isActive) =>
    api.patch(`${SIZE_BASE}${sizeId}/status/`, {
        is_active: isActive,
    });
