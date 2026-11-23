
import { useEffect, useState, useCallback, useRef } from "react";
import { toast } from "react-toastify";
import { Loader2, Plus, Search, X } from "lucide-react";

import {
    getCategories,
    createCategory,
    updateCategory,
    updateCategoryStatus,
} from "../../../services/AdminCatalogService/AdminCatalogService";

import CategoryTable from "../../../components/admin/catalog/CategoryTable";
import CategoryForm from "../../../components/admin/catalog/CategoryForm";
import Pagination from "../../../components/common/Pagination";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import Button from "../../../components/common/Button";

const PAGE_SIZE = 10;

const CategoriesPage = () => {
    // Search and pagination
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [page, setPage] = useState(1);

    // Category data
    const [rows, setRows] = useState([]);
    const [count, setCount] = useState(0);

    // Loading and error
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Prevent outdated requests
    const requestId = useRef(0);

    // Form states
    const [formOpen, setFormOpen] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [formBusy, setFormBusy] = useState(false);

    // Status confirmation
    const [busyId, setBusyId] = useState(null);
    const [dialog, setDialog] = useState({
        open: false,
        category: null,
    });

    // Debounce search
    useEffect(() => {
        requestId.current += 1;

        const timer = setTimeout(() => {
            setDebouncedSearch(search.trim());
            setPage(1);
        }, 400);

        return () => clearTimeout(timer);
    }, [search]);

    // Fetch categories
    const fetchCategories = useCallback(async ({ silent = false } = {}) => {
        const currentRequest = ++requestId.current;

        if (!silent) {
            setLoading(true);
        }

        setError("");

        try {
            const { data } = await getCategories({
                search: debouncedSearch,
                page,
            });

            if (currentRequest !== requestId.current) return;

            const results = data.results || [];

            setRows(results);
            setCount(data.count || 0);

            // Handle empty page after filtering or status change
            if (results.length === 0 && page > 1) {
                setPage(page - 1);
            }
        } catch (err) {
            if (currentRequest !== requestId.current) return;

            const message =
                err?.response?.data?.detail ||
                err?.response?.data?.message ||
                "Failed to load categories.";

            setError(message);
            toast.error(message);
        } finally {
            if (currentRequest === requestId.current) {
                setLoading(false);
            }
        }
    }, [debouncedSearch, page]);

    // Fetch after search debounce
    useEffect(() => {
        if (search.trim() !== debouncedSearch) return;

        fetchCategories();
    }, [search, debouncedSearch, fetchCategories]);

    // Open create form
    const openCreateForm = () => {
        setSelectedCategory(null);
        setFormOpen(true);
    };

    // Open edit form
    const openEditForm = (category) => {
        setSelectedCategory(category);
        setFormOpen(true);
    };

    // Close form
    const closeForm = () => {
        if (formBusy) return;

        setFormOpen(false);
        setSelectedCategory(null);
    };

    // Create or update category
    const handleFormSubmit = async (formData) => {
        if (formBusy) return;

        setFormBusy(true);

        try {
            const response = selectedCategory
                ? await updateCategory(selectedCategory.id, formData)
                : await createCategory(formData);

            toast.success(
                response.data.message ||
                `Category ${selectedCategory ? "updated" : "created"} successfully.`
            );

            setFormOpen(false);
            setSelectedCategory(null);

            await fetchCategories({ silent: true });

        } catch (err) {
            const data = err?.response?.data;

            const message =
                data?.detail ||
                data?.message ||
                data?.name?.[0] ||
                data?.image?.[0] ||
                data?.description?.[0] ||
                data?.non_field_errors?.[0] ||
                "Failed to save category.";

            toast.error(message);
        } finally {
            setFormBusy(false);
        }
    };

    // Open status confirmation
    const openStatusDialog = (category) => {
        setDialog({
            open: true,
            category,
        });
    };

    // Close status confirmation
    const closeStatusDialog = () => {
        if (busyId) return;

        setDialog({
            open: false,
            category: null,
        });
    };

    // Activate / deactivate category
    const confirmStatusChange = async () => {
        const category = dialog.category;

        if (!category || busyId) return;

        const newStatus = !category.is_active;

        setBusyId(category.id);

        try {
            const { data } = await updateCategoryStatus(
                category.id,
                newStatus
            );

            toast.success(
                data.message || "Category status updated successfully."
            );

            setDialog({
                open: false,
                category: null,
            });

            await fetchCategories({ silent: true });

        } catch (err) {
            const message =
                err?.response?.data?.message ||
                err?.response?.data?.detail ||
                "Failed to update category status.";

            toast.error(message);
        } finally {
            setBusyId(null);
        }
    };

    // Pagination
    const totalPages = Math.ceil(count / PAGE_SIZE);

    return (
        <div className="mx-auto max-w-7xl">

            {/* Page heading */}
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="font-heading text-3xl font-bold tracking-tight text-gray-900">
                        CATEGORIES
                    </h1>

                    <p className="mt-1 text-sm text-gray-500">
                        Manage football boot surface categories.
                    </p>
                </div>

                <Button onClick={openCreateForm}>
                    <span className="flex items-center gap-2">
                        <Plus className="h-4 w-4" />
                        Add Category
                    </span>
                </Button>
            </div>

            {/* Search */}
            <div className="mb-6 flex flex-wrap items-center gap-3">
                <div className="relative w-full max-w-sm">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

                    <input
                        type="text"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search categories..."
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

            {/* Error state */}
            {error ? (
                <div className="rounded-sm border border-red-200 bg-red-50 p-6 text-center">
                    <p className="text-sm font-semibold text-red-700">
                        {error}
                    </p>

                    <button
                        type="button"
                        onClick={() => fetchCategories()}
                        className="mt-3 rounded-sm bg-black px-4 py-2 text-[11px] font-bold uppercase tracking-widest text-white"
                    >
                        Retry
                    </button>
                </div>
            ) : loading ? (
                /* Loading state */
                <div className="flex items-center justify-center rounded-sm border border-gray-200 bg-white py-24 text-gray-500">
                    <Loader2 className="h-6 w-6 animate-spin" />
                </div>
            ) : (
                <>
                    {/* Category table */}
                    <CategoryTable
                        rows={rows}
                        busyId={busyId}
                        onEdit={openEditForm}
                        onToggleStatus={openStatusDialog}
                    />

                    {/* Pagination */}
                    <div className="mt-6">
                        <Pagination
                            page={page}
                            totalPages={totalPages}
                            count={count}
                            pageSize={PAGE_SIZE}
                            onChange={(newPage) => {
                                if (
                                    newPage >= 1 &&
                                    newPage <= totalPages
                                ) {
                                    setPage(newPage);
                                }
                            }}
                        />
                    </div>
                </>
            )}

            {/* Create / Edit form */}
            <CategoryForm
                open={formOpen}
                category={selectedCategory}
                busy={formBusy}
                onClose={closeForm}
                onSubmit={handleFormSubmit}
            />

            {/* Activate / Deactivate confirmation */}
            <ConfirmDialog
                open={dialog.open}
                danger={dialog.category?.is_active}
                busy={!!busyId}
                title={
                    dialog.category?.is_active
                        ? "Deactivate this category?"
                        : "Activate this category?"
                }
                message={
                    dialog.category?.is_active
                        ? `Are you sure you want to deactivate ${dialog.category?.name}?`
                        : `Are you sure you want to activate ${dialog.category?.name}?`
                }
                confirmLabel={
                    dialog.category?.is_active
                        ? "Deactivate"
                        : "Activate"
                }
                onCancel={closeStatusDialog}
                onConfirm={confirmStatusChange}
            />
        </div>
    );
};

export default CategoriesPage;
