import api from "../api";

export const getPublicBrands = async () => {
  const response = await api.get("/catalog/brands/");
  return response.data;
};

export const getPublicCategories = async () => {
  const response = await api.get("/catalog/categories/");
  return response.data;
};

export const getPublicProducts = async (params = {}) => {
  const response = await api.get("/products/", { params });
  return response.data;
};

export const getPublicProductById = async (productId) => {
    const response = await api.get(`/products/${productId}/`);
    return response.data;
};

export const getFeaturedProducts = async () => {
  const response = await api.get("/products/featured/");
  return response.data;
};