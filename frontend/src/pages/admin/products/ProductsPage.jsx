
import { useEffect, useState, useCallback, useRef } from "react";
import { toast } from "react-toastify";
import { Loader2, Plus, Search, X } from "lucide-react";

import { useNavigate } from "react-router-dom";

import {
    getProducts,
    createProduct,
    updateProduct,
    deleteProduct,
    getDeletedProducts,
    restoreProduct,
} from "../../../services/AdminProductService/AdminProductService";

import Pagination from "../../../components/common/Pagination";
import Button from "../../../components/common/Button";
import ProductTable from "../../../components/admin/products/ProductTable";
import ProductForm from "../../../components/admin/products/ProductForm";
import DeletedProductTable from "../../../components/admin/products/DeletedProductTable";

import ConfirmDialog from "../../../components/common/ConfirmDialog";

const PAGE_SIZE = 10;

const ProductsPage = () => {

    const navigate = useNavigate();

    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [page, setPage] = useState(1);

    const [rows, setRows] = useState([]);
    const [count, setCount] = useState(0);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Product form state
    const [formOpen, setFormOpen] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [saving, setSaving] = useState(false);


    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [selectedDeleteProduct, setSelectedDeleteProduct] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const [showDeleted, setShowDeleted] = useState(false);
    const [restoring, setRestoring] = useState(false);

    const requestId = useRef(0);

    // Debounce search input
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search.trim());
            setPage(1);
        }, 400);

        return () => clearTimeout(timer);
    }, [search]);

    // Fetch products
    const fetchProducts = useCallback(async ({ silent = false } = {}) => {
        const currentRequest = ++requestId.current;

        if (!silent) setLoading(true);

        setError("");

        try {
            const { data } = showDeleted
                ? await getDeletedProducts({
                    search: debouncedSearch,
                    page,
                })
                : await getProducts({
                    search: debouncedSearch,
                    page,
                });

            if (currentRequest !== requestId.current) return;

            const results = data.results || [];

            setRows(results);
            setCount(data.count || 0);

            if (results.length === 0 && page > 1) {
                setPage(page - 1);
            }
        } catch (err) {
            if (currentRequest !== requestId.current) return;

            const message =
                err?.response?.data?.detail ||
                err?.response?.data?.message ||
                "Failed to load products.";

            setError(message);
            toast.error(message);
        } finally {
            if (currentRequest === requestId.current) {
                setLoading(false);
            }
        }
    }, [debouncedSearch, page,showDeleted]);

    useEffect(() => {
        if (search.trim() !== debouncedSearch) return;

        fetchProducts();
    }, [search, debouncedSearch, fetchProducts]);

    // Open form for creating a product
    const handleAddProduct = () => {
        setSelectedProduct(null);
        setFormOpen(true);
    };

    // Close product form
    const handleCloseForm = () => {
        if (saving) return;

        setFormOpen(false);
        setSelectedProduct(null);
    };

    // Create or update product
    const handleProductSubmit = async (productData) => {
        if (saving) return;

        setSaving(true);

        try {
            if (selectedProduct) {
                await updateProduct(selectedProduct.id, productData);
                toast.success("Product updated successfully.");
            } else {
                await createProduct(productData);
                toast.success("Product created successfully.");
            }

            setFormOpen(false);
            setSelectedProduct(null);

            await fetchProducts({ silent: true });
        } catch (err) {
            const responseData = err?.response?.data;

            const message =
                responseData?.message ||
                responseData?.detail ||
                "Unable to save product.";

            toast.error(message);
        } finally {
            setSaving(false);
        }
    };


    const handleEditProduct = (product) => {
        setSelectedProduct(product);
        setFormOpen(true);
    };


    const handleDeleteProduct = (product) => {
        setSelectedDeleteProduct(product);
        setDeleteDialogOpen(true);
    };

    const handleCancelDelete = () => {
        if (deleting) return;

        setDeleteDialogOpen(false);
        setSelectedDeleteProduct(null);
    };

    const handleConfirmDelete = async () => {
        if (!selectedDeleteProduct || deleting) return;

        setDeleting(true);

        try {
            await deleteProduct(selectedDeleteProduct.id);

            toast.success("Product deleted successfully.");

            setDeleteDialogOpen(false);
            setSelectedDeleteProduct(null);

            await fetchProducts({ silent: true });
        } catch (err) {
            const message =
                err?.response?.data?.message ||
                err?.response?.data?.detail ||
                "Unable to delete product.";

            toast.error(message);
        } finally {
            setDeleting(false);
        }
    };

    const handleRestoreProduct = async (product) => {
        if (restoring) return;

        setRestoring(true);

        try {
            await restoreProduct(product.id);

            toast.success("Product restored successfully.");

            await fetchProducts({ silent: true });
        } catch (err) {
            const message =
                err?.response?.data?.message ||
                err?.response?.data?.detail ||
                "Unable to restore product.";

            toast.error(message);
        } finally {
            setRestoring(false);
        }
    };

    const handleManageProduct = (product) => {
        navigate(`/admin/products/${product.id}/manage`);
    };

    const totalPages = Math.ceil(count / PAGE_SIZE);

    return (
        <div className="mx-auto max-w-7xl">

            {/* Page heading */}
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="font-heading text-3xl font-bold tracking-tight text-gray-900">
                        PRODUCTS
                    </h1>

                    <p className="mt-1 text-sm text-gray-500">
                        {showDeleted
                            ? "View and restore deleted products."
                            : "Manage your football boot products."}
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={() => {
                            setShowDeleted((previous) => !previous);
                            setPage(1);
                        }}
                        className="rounded-sm border border-gray-300 px-4 py-2.5 text-xs font-bold uppercase tracking-widest text-gray-700 transition hover:border-black hover:bg-gray-50"
                    >
                        {showDeleted ? "View Products" : "View Deleted Products"}
                    </button>

                    {!showDeleted && (
                        <Button onClick={handleAddProduct}>
                            <span className="flex items-center gap-2">
                                <Plus className="h-4 w-4" />
                                Add Product
                            </span>
                        </Button>
                    )}
                </div>
            </div>
            {/* Search */}
            <div className="mb-6 flex flex-wrap items-center gap-3">
                <div className="relative w-full max-w-sm">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

                    <input
                        type="text"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search products..."
                        className="w-full rounded-sm border border-gray-300 py-2.5 pl-9 pr-9 text-sm outline-none focus:border-black"
                    />

                    {search && (
                        <button
                            type="button"
                            onClick={() => setSearch("")}
                            aria-label="Clear search"
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* Product list */}
            {error ? (
                <div className="rounded-sm border border-red-200 bg-red-50 p-6 text-center">
                    <p className="text-sm font-semibold text-red-700">
                        {error}
                    </p>

                    <button
                        type="button"
                        onClick={() => fetchProducts()}
                        className="mt-3 rounded-sm bg-black px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-white"
                    >
                        Retry
                    </button>
                </div>
            ) : loading ? (
                <div className="flex items-center justify-center rounded-sm border border-gray-200 bg-white py-24 text-gray-500">
                    <Loader2 className="h-6 w-6 animate-spin" />
                </div>
            ) : (
                <>
                    {showDeleted ? (
                        <DeletedProductTable
                            rows={rows}
                            onRestore={handleRestoreProduct}
                        />
                    ) : (
                        <ProductTable
                            rows={rows}
                            onEdit={handleEditProduct}
                            onDelete={handleDeleteProduct}
                            onManage={handleManageProduct}
                        />
                    )}

                    <div className="mt-6">
                        <Pagination
                            page={page}
                            totalPages={totalPages}
                            count={count}
                            pageSize={PAGE_SIZE}
                            label="products"
                            onChange={(newPage) => {
                                if (newPage >= 1 && newPage <= totalPages) {
                                    setPage(newPage);
                                }
                            }}
                        />
                    </div>
                </>
            )}

            {/* Product form modal */}
            <ProductForm
                open={formOpen}
                product={selectedProduct}
                busy={saving}
                onClose={handleCloseForm}
                onSubmit={handleProductSubmit}
            />

            <ConfirmDialog
                open={deleteDialogOpen}
                title="Delete Product"
                message={`Are you sure you want to delete "${selectedDeleteProduct?.name || ""}"? This product will be moved to the deleted products list.`}
                confirmLabel="Delete"
                danger={true}
                busy={deleting}
                onCancel={handleCancelDelete}
                onConfirm={handleConfirmDelete}
            />

        </div>
    );
};

export default ProductsPage;
