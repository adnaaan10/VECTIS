import api from "../api";

const PRODUCT_BASE = "/admin/products/";
const PRODUCT_CATEGORY_BASE = "/admin/product-categories/";
const PRODUCT_COLOUR_BASE = "/admin/product-colours/";
const PRODUCT_COLOUR_IMAGE_BASE ="/admin/product-colour-images/";
const PRODUCT_VARIANT_BASE = "/admin/product-variants/";
const SIZE_BASE = "/catalog/admin/sizes/";

// Get products with search and pagination
export const getProducts = ({
    search = "",
    page = 1,
    ordering = "",
} = {}) => {
    const params = { page };

    if (search.trim()) params.search = search.trim();
    if (ordering) params.ordering = ordering;

    return api.get(PRODUCT_BASE, { params });
};

// Create a new product
export const createProduct = (productData) =>
    api.post(PRODUCT_BASE, productData);

// Update an existing product
export const updateProduct = (productId, productData) =>
    api.patch(`${PRODUCT_BASE}${productId}/`, productData);

// Soft-delete a product
export const deleteProduct = (productId) =>
    api.patch(`${PRODUCT_BASE}${productId}/soft-delete/`);

// Get soft-deleted products
export const getDeletedProducts = ({
    search = "",
    page = 1,
} = {}) => {
    const params = { page };

    if (search.trim()) params.search = search.trim();

    return api.get(`${PRODUCT_BASE}deleted/`, { params });
};

// Restore a soft-deleted product
export const restoreProduct = (productId) =>
    api.patch(`${PRODUCT_BASE}${productId}/restore/`);

// Publish a draft product
export const publishProduct = (productId) =>
    api.patch(`${PRODUCT_BASE}${productId}/publish/`);

// Deactivate an active product
export const deactivateProduct = (productId) =>
    api.patch(`${PRODUCT_BASE}${productId}/deactivate/`);

// Reactivate an inactive product
export const reactivateProduct = (productId) =>
    api.patch(`${PRODUCT_BASE}${productId}/reactivate/`);

// Get individual product detail
export const getProduct = (productId) =>
    api.get(`${PRODUCT_BASE}${productId}/`);


export const getProductCategories = (productId) =>
    api.get(PRODUCT_CATEGORY_BASE, {
        params: { product: productId },
    });

export const assignProductCategory = (productId, categoryId) =>
    api.post(PRODUCT_CATEGORY_BASE, {
        product: productId,
        category: categoryId,
    });

export const removeProductCategory = (assignmentId) =>
    api.delete(`${PRODUCT_CATEGORY_BASE}${assignmentId}/`);



export const getProductColours = (productId) =>
    api.get(PRODUCT_COLOUR_BASE, {
        params: { product: productId },
    });

export const addProductColour = (productId, colourData) =>
    api.post(PRODUCT_COLOUR_BASE, {
        product: productId,
        ...colourData,
    });

export const updateProductColour = (colourId, colourData) =>
    api.patch(`${PRODUCT_COLOUR_BASE}${colourId}/`, colourData);


export const getProductColourImages = (colourId) =>
    api.get(PRODUCT_COLOUR_IMAGE_BASE, {
        params: { product_colour: colourId },
    });

export const uploadProductColourImage = (formData) =>
    api.post(PRODUCT_COLOUR_IMAGE_BASE, formData, {
        headers: {
            "Content-Type": "multipart/form-data",
        },
    });

export const updateProductColourImage = (imageId, imageData) =>
    api.patch(`${PRODUCT_COLOUR_IMAGE_BASE}${imageId}/`, imageData);

export const deleteProductColourImage = (imageId) =>
    api.delete(`${PRODUCT_COLOUR_IMAGE_BASE}${imageId}/`);

export const reorderProductColourImages = (productColourId, imageIds) =>
    api.post(`${PRODUCT_COLOUR_IMAGE_BASE}reorder/`, {
        product_colour: productColourId,
        image_ids: imageIds,
    });


export const getSizes = () =>
    api.get(SIZE_BASE);

export const updateSizeStatus = (sizeId, isActive) =>
    api.patch(`${SIZE_BASE}${sizeId}/status/`, {
        is_active: isActive,
    });


export const getProductVariants = (colourId) =>
    api.get(PRODUCT_VARIANT_BASE, {
        params: {
            product_colour: colourId,
        },
    });

export const createProductVariants = (colourId, sizes) =>
    api.post(
        `${PRODUCT_VARIANT_BASE}by-colour/${colourId}/`,
        {
            sizes,
        }
    );

export const updateProductVariant = (variantId, data) =>
    api.patch(`${PRODUCT_VARIANT_BASE}${variantId}/`, data);

export const updateProductVariantStatus = (variantId, newStatus) =>
    api.patch(`${PRODUCT_VARIANT_BASE}${variantId}/status/`, {
        status: newStatus,
    });
