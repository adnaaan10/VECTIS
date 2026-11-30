
import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Pencil } from "lucide-react";
import { toast } from "react-toastify";
import { getProduct, updateProduct, publishProduct, deactivateProduct, reactivateProduct} from "../../../services/AdminProductService/AdminProductService";

import ProductForm from "../../../components/admin/products/ProductForm";
import Button from "../../../components/common/Button";
import ProductCategories from "../../../components/admin/products/ProductCategories";
import ProductColours from "../../../components/admin/products/ProductColours";
import ProductImages from "../../../components/admin/products/ProductImages";
import ProductSizesVariants from "../../../components/admin/products/ProductSizesVariants";
import ConfirmDialog from "../../../components/common/ConfirmDialog";

const tabs = [
    { id: "details", label: "Details" },
    { id: "categories", label: "Categories" },
    { id: "colours", label: "Colours" },
    { id: "images", label: "Images" },
    { id: "variants", label: "Sizes & Variants" },
];

const ProductManagementPage = () => {
    const { productId } = useParams();
    const navigate = useNavigate();

    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [activeTab, setActiveTab] = useState("details");

    const [formOpen, setFormOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [showPublishDialog, setShowPublishDialog] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [showDeactivateDialog, setShowDeactivateDialog] = useState(false);
    const [deactivating, setDeactivating] = useState(false);
    const [showReactivateDialog, setShowReactivateDialog] = useState(false);
    const [reactivating, setReactivating] = useState(false);

    useEffect(() => {
        const fetchProduct = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await getProduct(productId);
                setProduct(response.data);
            } catch (error) {
                console.error("Failed to fetch product:", error);
                setError(
                    error.response?.data?.detail ||
                    "Failed to load product details."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchProduct();
    }, [productId]);


    const handleProductUpdate = async (productData) => {
        if (saving) return;

        setSaving(true);

        try {
            await updateProduct(productId, productData);

            toast.success("Product updated successfully.");

            setFormOpen(false);

            // Refresh product details
            const { data } = await getProduct(productId);
            setProduct(data);

        } catch (err) {
            const responseData = err?.response?.data;

            const message =
                responseData?.message ||
                responseData?.detail ||
                "Unable to update product.";

            toast.error(message);
        } finally {
            setSaving(false);
        }
    };


    const handlePublish = async () => {
        try {
            await publishProduct(productId);

            toast.success("Product published successfully.");

            const response = await getProduct(productId);
            setProduct(response.data);

            return true;
        } catch (error) {
            const data = error.response?.data;

            if (data?.errors) {
                toast.error(
                    Object.values(data.errors).flat().join(" ")
                );
            } else {
                toast.error(
                    data?.message || "Failed to publish product."
                );
            }

            return false;
        }
    };

    const handleConfirmPublish = async () => {
        setPublishing(true);

        try {
            const success = await handlePublish();

            if (success) {
                setShowPublishDialog(false);
            }
        } finally {
            setPublishing(false);
        }
    };

    const handleDeactivate = async () => {
        try {
            await deactivateProduct(productId);

            toast.success("Product deactivated successfully.");

            const response = await getProduct(productId);
            setProduct(response.data);

            return true;
        } catch (error) {
            const data = error.response?.data;

            toast.error(
                data?.message || "Failed to deactivate product."
            );

            return false;
        }
    };

    const handleConfirmDeactivate = async () => {
        setDeactivating(true);

        try {
            const success = await handleDeactivate();

            if (success) {
                setShowDeactivateDialog(false);
            }
        } finally {
            setDeactivating(false);
        }
    };

    const handleReactivate = async () => {
        try {
            await reactivateProduct(productId);

            toast.success("Product reactivated successfully.");

            const response = await getProduct(productId);
            setProduct(response.data);

            return true;
        } catch (error) {
            const data = error.response?.data;

            if (data?.errors) {
                toast.error(
                    Object.values(data.errors).flat().join(" ")
                );
            } else {
                toast.error(
                    data?.message || "Failed to reactivate product."
                );
            }

            return false;
        }
    };

    const handleConfirmReactivate = async () => {
        setReactivating(true);

        try {
            const success = await handleReactivate();

            if (success) {
                setShowReactivateDialog(false);
            }
        } finally {
            setReactivating(false);
        }
    };

    return (
        <div className="space-y-6">
            <button
                type="button"
                onClick={() => navigate("/admin/products")}
                className="flex items-center gap-2 text-sm font-medium text-gray-600 transition hover:text-gray-900"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to Products
            </button>

            {loading ? (
                <p className="text-sm text-gray-500">
                    Loading product details...
                </p>
            ) : error ? (
                <div className="rounded-sm border border-red-200 bg-red-50 p-4">
                    <p className="text-sm text-red-600">{error}</p>
                </div>
            ) : product ? (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h1 className="font-heading text-2xl font-bold text-gray-900">
                                {product.name}
                            </h1>

                            <p className="mt-1 text-sm text-gray-500">
                                {product.brand_name || "—"} · {product.status}
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            {activeTab === "details" && (
                                <Button onClick={() => setFormOpen(true)} variant="secondary">
                                    <span className="flex items-center gap-2">
                                        <Pencil className="h-4 w-4" />
                                        Edit Details
                                    </span>
                                </Button>
                            )}

                            {product.status === "DRAFT" && (
                                <Button onClick={() => setShowPublishDialog(true)}>
                                    Publish Product
                                </Button>
                            )}

                            {product.status === "ACTIVE" && (
                                <Button
                                    variant="outline"
                                    onClick={() => setShowDeactivateDialog(true)}
                                >
                                    Deactivate Product
                                </Button>
                            )}

                            {product.status === "INACTIVE" && (
                                <Button
                                    variant="outline"
                                    onClick={() => setShowReactivateDialog(true)}
                                >
                                    Reactivate Product
                                </Button>
                            )}
                        </div>

                    </div>

                    {/* Tab navigation */}
                    <div className="border-b border-gray-200">
                        <nav className="-mb-px flex gap-8 overflow-x-auto">
                            {tabs.map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`shrink-0 border-b-2 px-1 pb-3 text-sm font-medium transition ${
                                        activeTab === tab.id
                                            ? "border-gray-900 text-gray-900"
                                            : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700"
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </nav>
                    </div>

                    {/* Active tab content */}
                    {activeTab === "details" ? (
                        <div className="space-y-6">

                            {/* Basic Information */}
                            <section className="rounded-sm border border-gray-200 bg-white p-6">
                                <h2 className="font-heading text-lg font-bold text-gray-900">
                                    Basic Information
                                </h2>

                                <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Product Name
                                        </p>
                                        <p className="mt-2 text-sm font-semibold text-gray-900">
                                            {product.name}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Brand
                                        </p>
                                        <p className="mt-2 text-sm font-semibold text-gray-900">
                                            {product.brand_name || "—"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Model
                                        </p>
                                        <p className="mt-2 text-sm text-gray-900">
                                            {product.model || "—"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Featured Product
                                        </p>
                                        <p className="mt-2 text-sm text-gray-900">
                                            {product.is_featured ? "Yes" : "No"}
                                        </p>
                                    </div>
                                </div>
                            </section>

                            {/* Pricing */}
                            <section className="rounded-sm border border-gray-200 bg-white p-6">
                                <h2 className="font-heading text-lg font-bold text-gray-900">
                                    Pricing
                                </h2>

                                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="rounded-sm bg-gray-50 p-4">
                                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Regular Price
                                        </p>
                                        <p className="mt-2 text-xl font-bold text-gray-900">
                                            ₹{Number(product.regular_price).toLocaleString("en-IN")}
                                        </p>
                                    </div>

                                    <div className="rounded-sm bg-gray-50 p-4">
                                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Selling Price
                                        </p>
                                        <p className="mt-2 text-xl font-bold text-gray-900">
                                            ₹{Number(product.selling_price).toLocaleString("en-IN")}
                                        </p>
                                    </div>
                                </div>
                            </section>

                            {/* Descriptions */}
                            <section className="rounded-sm border border-gray-200 bg-white p-6">
                                <h2 className="font-heading text-lg font-bold text-gray-900">
                                    Description
                                </h2>

                                <div className="mt-5 space-y-5">
                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Short Description
                                        </p>
                                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                                            {product.short_description || "—"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Full Description
                                        </p>
                                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                                            {product.description || "—"}
                                        </p>
                                    </div>
                                </div>
                            </section>

                            {/* Specifications */}
                            <section className="rounded-sm border border-gray-200 bg-white p-6">
                                <h2 className="font-heading text-lg font-bold text-gray-900">
                                    Specifications
                                </h2>

                                <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Upper Material
                                        </p>
                                        <p className="mt-2 text-sm text-gray-900">
                                            {product.upper_material || "—"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Sole Material
                                        </p>
                                        <p className="mt-2 text-sm text-gray-900">
                                            {product.sole_material || "—"}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Country of Origin
                                        </p>
                                        <p className="mt-2 text-sm text-gray-900">
                                            {product.country_of_origin || "—"}
                                        </p>
                                    </div>
                                </div>
                            </section>
                        </div>
                    ) : activeTab === "categories" ? (
                        <ProductCategories productId={productId} />
                    ) : activeTab === "colours" ? (
                        <ProductColours productId={productId} />
                    ) : activeTab === "images" ? (
                        <ProductImages productId={productId} />
                    ) : activeTab === "variants" ? (
                        <ProductSizesVariants productId={productId} />
                    ) : null}  
                </>
            ) : null}

            <ProductForm
                open={formOpen}
                product={product}
                busy={saving}
                onClose={() => {
                    if (!saving) {
                        setFormOpen(false);
                    }
                }}
                onSubmit={handleProductUpdate}
            />

            <ConfirmDialog
                open={showPublishDialog}
                title="Publish Product"
                message={`Are you sure you want to publish "${product?.name || ""}"? This product will become available to customers.`}
                confirmLabel="Publish"
                danger={false}
                busy={publishing}
                onCancel={() => setShowPublishDialog(false)}
                onConfirm={handleConfirmPublish}
            />

            <ConfirmDialog
                open={showDeactivateDialog}
                title="Deactivate Product"
                message={`Are you sure you want to deactivate "${product?.name || ""}"? This product will no longer be available to customers.`}
                confirmLabel="Deactivate"
                danger={true}
                busy={deactivating}
                onCancel={() => setShowDeactivateDialog(false)}
                onConfirm={handleConfirmDeactivate}
            />

            <ConfirmDialog
                open={showReactivateDialog}
                title="Reactivate Product"
                message={`Are you sure you want to reactivate "${product?.name || ""}"? This product will become available to customers again.`}
                confirmLabel="Reactivate"
                danger={false}
                busy={reactivating}
                onCancel={() => setShowReactivateDialog(false)}
                onConfirm={handleConfirmReactivate}
            />

        </div>
    );
};

export default ProductManagementPage;
