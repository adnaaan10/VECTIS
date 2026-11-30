
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "react-toastify";

import Button from "../../common/Button";
import { getBrands } from "../../../services/AdminCatalogService/AdminCatalogService";

const INITIAL_FORM = {
    brand: "",
    name: "",
    model: "",
    short_description: "",
    description: "",
    regular_price: "",
    selling_price: "",
    upper_material: "",
    sole_material: "",
    country_of_origin: "",
    is_featured: false,
};

const ProductForm = ({
    open,
    product = null,
    busy = false,
    onClose,
    onSubmit,
}) => {
    const [form, setForm] = useState(INITIAL_FORM);
    const [brands, setBrands] = useState([]);
    const [loadingBrands, setLoadingBrands] = useState(false);

    const isEditing = Boolean(product);

    // Load active brands and populate the form.
    useEffect(() => {
        if (!open) return;

        const loadFormData = async () => {
            setLoadingBrands(true);

            try {
                let page = 1;
                let allBrands = [];
                let hasNextPage = true;

                while (hasNextPage) {
                    const { data } = await getBrands({ page });

                    allBrands = [...allBrands, ...(data.results || [])];

                    hasNextPage = Boolean(data.next);
                    page += 1;
                }

                setBrands(
                    allBrands.filter((brand) => brand.is_active)
                );
            } catch (error) {
                toast.error("Failed to load brands.");
                setBrands([]);
            } finally {
                setLoadingBrands(false);
            }
        };

        setForm(
            product
                ? {
                    brand: product.brand || "",
                    name: product.name || "",
                    model: product.model || "",
                    short_description: product.short_description || "",
                    description: product.description || "",
                    regular_price: product.regular_price || "",
                    selling_price: product.selling_price || "",
                    upper_material: product.upper_material || "",
                    sole_material: product.sole_material || "",
                    country_of_origin: product.country_of_origin || "",
                    is_featured: product.is_featured || false,
                }
                : INITIAL_FORM
        );

        loadFormData();
    }, [open, product]);

    if (!open) return null;

    const handleChange = (event) => {
        const { name, value, type, checked } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: type === "checkbox" ? checked : value,
        }));
    };

    const handleSubmit = (event) => {
        event.preventDefault();

        const payload = {
            brand: form.brand,
            name: form.name.trim(),
            model: form.model.trim() || null,
            short_description: form.short_description.trim() || null,
            description: form.description.trim(),
            regular_price: form.regular_price,
            selling_price: form.selling_price,
            upper_material: form.upper_material.trim() || null,
            sole_material: form.sole_material.trim() || null,
            country_of_origin: form.country_of_origin.trim() || null,
            is_featured: form.is_featured,
        };

        onSubmit(payload);
    };

    const inputClass =
        "w-full rounded-sm border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-black disabled:bg-gray-100";

    const labelClass =
        "mb-2 block text-xs font-bold uppercase tracking-widest text-gray-700";

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 px-4 py-8">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="product-form-title"
                className="my-auto w-full max-w-2xl rounded-sm border border-gray-200 bg-white p-6"
            >
                {/* Heading */}
                <div className="mb-6 flex items-center justify-between">
                    <div>
                        <h2
                            id="product-form-title"
                            className="font-heading text-xl font-bold text-gray-900"
                        >
                            {isEditing ? "EDIT PRODUCT" : "ADD PRODUCT"}
                        </h2>

                        <p className="mt-1 text-xs text-gray-500">
                            {isEditing
                                ? "Update product information."
                                : "Add a new football boot product."}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        aria-label="Close form"
                        className="rounded-sm p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">

                    {/* Brand */}
                    <div>
                        <label htmlFor="product-brand" className={labelClass}>
                            Brand *
                        </label>

                        <select
                            id="product-brand"
                            name="brand"
                            value={form.brand}
                            onChange={handleChange}
                            required
                            disabled={busy || loadingBrands}
                            className={inputClass}
                        >
                            <option value="">
                                {loadingBrands
                                    ? "Loading brands..."
                                    : "Select a brand"}
                            </option>

                            {brands.map((brand) => (
                                <option key={brand.id} value={brand.id}>
                                    {brand.name}
                                </option>
                            ))}
                        </select>

                        {!loadingBrands && brands.length === 0 && (
                            <p className="mt-1 text-xs text-red-600">
                                No active brands available. Add an active brand first.
                            </p>
                        )}
                    </div>

                    {/* Product name and model */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label htmlFor="product-name" className={labelClass}>
                                Product Name *
                            </label>

                            <input
                                id="product-name"
                                name="name"
                                type="text"
                                value={form.name}
                                onChange={handleChange}
                                placeholder="e.g. Predator Elite"
                                maxLength={255}
                                required
                                disabled={busy}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label htmlFor="product-model" className={labelClass}>
                                Model
                            </label>

                            <input
                                id="product-model"
                                name="model"
                                type="text"
                                value={form.model}
                                onChange={handleChange}
                                placeholder="e.g. FT, Laceless, Vapor 16"
                                maxLength={150}
                                disabled={busy}
                                className={inputClass}
                            />
                        </div>
                    </div>

                    {/* Short description */}
                    <div>
                        <label
                            htmlFor="product-short-description"
                            className={labelClass}
                        >
                            Short Description
                        </label>

                        <textarea
                            id="product-short-description"
                            name="short_description"
                            value={form.short_description}
                            onChange={handleChange}
                            placeholder="A short introduction to the product"
                            rows={2}
                            disabled={busy}
                            className={`${inputClass} resize-none`}
                        />
                    </div>

                    {/* Full description */}
                    <div>
                        <label
                            htmlFor="product-description"
                            className={labelClass}
                        >
                            Description *
                        </label>

                        <textarea
                            id="product-description"
                            name="description"
                            value={form.description}
                            onChange={handleChange}
                            placeholder="Enter the full product description"
                            rows={4}
                            required
                            disabled={busy}
                            className={`${inputClass} resize-none`}
                        />
                    </div>

                    {/* Prices */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="product-regular-price"
                                className={labelClass}
                            >
                                Regular Price (₹) *
                            </label>

                            <input
                                id="product-regular-price"
                                name="regular_price"
                                type="number"
                                value={form.regular_price}
                                onChange={handleChange}
                                placeholder="e.g. 14999"
                                min="0.01"
                                step="0.01"
                                required
                                disabled={busy}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="product-selling-price"
                                className={labelClass}
                            >
                                Selling Price (₹) *
                            </label>

                            <input
                                id="product-selling-price"
                                name="selling_price"
                                type="number"
                                value={form.selling_price}
                                onChange={handleChange}
                                placeholder="e.g. 11999"
                                min="0.01"
                                step="0.01"
                                required
                                disabled={busy}
                                className={inputClass}
                            />
                        </div>
                    </div>

                    {/* Materials */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="product-upper-material"
                                className={labelClass}
                            >
                                Upper Material
                            </label>

                            <input
                                id="product-upper-material"
                                name="upper_material"
                                type="text"
                                value={form.upper_material}
                                onChange={handleChange}
                                placeholder="e.g. Synthetic"
                                maxLength={100}
                                disabled={busy}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="product-sole-material"
                                className={labelClass}
                            >
                                Sole Material
                            </label>

                            <input
                                id="product-sole-material"
                                name="sole_material"
                                type="text"
                                value={form.sole_material}
                                onChange={handleChange}
                                placeholder="e.g. TPU"
                                maxLength={100}
                                disabled={busy}
                                className={inputClass}
                            />
                        </div>
                    </div>

                    {/* Country of origin */}
                    <div>
                        <label
                            htmlFor="product-country"
                            className={labelClass}
                        >
                            Country of Origin
                        </label>

                        <input
                            id="product-country"
                            name="country_of_origin"
                            type="text"
                            value={form.country_of_origin}
                            onChange={handleChange}
                            placeholder="e.g. Vietnam"
                            maxLength={100}
                            disabled={busy}
                            className={inputClass}
                        />
                    </div>

                    {/* Featured */}
                    <label className="flex cursor-pointer items-center gap-3">
                        <input
                            type="checkbox"
                            name="is_featured"
                            checked={form.is_featured}
                            onChange={handleChange}
                            disabled={busy}
                            className="h-4 w-4 accent-black"
                        />

                        <span className="text-sm font-medium text-gray-700">
                            Mark as featured product
                        </span>
                    </label>

                    {/* Actions */}
                    <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
                        <Button
                            variant="secondary"
                            onClick={onClose}
                            disabled={busy}
                        >
                            Cancel
                        </Button>

                        <Button
                            type="submit"
                            disabled={
                                busy ||
                                loadingBrands ||
                                brands.length === 0 ||
                                !form.brand ||
                                !form.name.trim() ||
                                !form.description.trim() ||
                                !form.regular_price ||
                                !form.selling_price
                            }
                        >
                            {busy
                                ? "Saving..."
                                : isEditing
                                    ? "Update Product"
                                    : "Create Product"}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ProductForm;
