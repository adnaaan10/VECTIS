
import { useEffect, useState, useCallback, useRef } from "react";
import { toast } from "react-toastify";
import { Loader2, Plus, Search, X } from "lucide-react";

import {
    getBrands,
    createBrand,
    updateBrand,
    updateBrandStatus,
} from "../../../services/AdminCatalogService/AdminCatalogService";

import BrandTable from "../../../components/admin/catalog/BrandTable";
import BrandForm from "../../../components/admin/catalog/BrandForm";
import Pagination from "../../../components/common/Pagination";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import Button from "../../../components/common/Button";

const PAGE_SIZE = 10;

const BrandsPage = () => {
    // Search and pagination
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [page, setPage] = useState(1);

    // Brand data
    const [rows, setRows] = useState([]);
    const [count, setCount] = useState(0);

    // Loading and error
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Prevent outdated requests
    const requestId = useRef(0);

    // Form states
    const [formOpen, setFormOpen] = useState(false);
    const [selectedBrand, setSelectedBrand] = useState(null);
    const [formBusy, setFormBusy] = useState(false);

    // Status confirmation
    const [busyId, setBusyId] = useState(null);
    const [dialog, setDialog] = useState({
        open: false,
        brand: null,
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

    // Fetch brands
    const fetchBrands = useCallback(async ({ silent = false } = {}) => {
        const currentRequest = ++requestId.current;

        if (!silent) {
            setLoading(true);
        }

        setError("");

        try {
            const { data } = await getBrands({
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
                "Failed to load brands.";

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

        fetchBrands();
    }, [search, debouncedSearch, fetchBrands]);

    // Open create form
    const openCreateForm = () => {
        setSelectedBrand(null);
        setFormOpen(true);
    };

    // Open edit form
    const openEditForm = (brand) => {
        setSelectedBrand(brand);
        setFormOpen(true);
    };

    // Close form
    const closeForm = () => {
        if (formBusy) return;

        setFormOpen(false);
        setSelectedBrand(null);
    };

    // Create or update brand
    const handleFormSubmit = async (formData) => {
        if (formBusy) return;

        setFormBusy(true);

        try {
            const response = selectedBrand
                ? await updateBrand(selectedBrand.id, formData)
                : await createBrand(formData);

            toast.success(
                response.data.message ||
                `Brand ${selectedBrand ? "updated" : "created"} successfully.`
            );

            setFormOpen(false);
            setSelectedBrand(null);

            // Refresh without full-page loader
            await fetchBrands({ silent: true });

        } catch (err) {
            const data = err?.response?.data;

            const message =
                data?.detail ||
                data?.message ||
                data?.name?.[0] ||
                data?.logo?.[0] ||
                data?.description?.[0] ||
                "Failed to save brand.";

            toast.error(message);
        } finally {
            setFormBusy(false);
        }
    };

    // Open status confirmation
    const openStatusDialog = (brand) => {
        setDialog({
            open: true,
            brand,
        });
    };

    // Close status confirmation
    const closeStatusDialog = () => {
        if (busyId) return;

        setDialog({
            open: false,
            brand: null,
        });
    };

    // Activate / deactivate brand
    const confirmStatusChange = async () => {
        const brand = dialog.brand;

        if (!brand || busyId) return;

        const newStatus = !brand.is_active;

        setBusyId(brand.id);

        try {
            const { data } = await updateBrandStatus(
                brand.id,
                newStatus
            );

            toast.success(
                data.message || "Brand status updated successfully."
            );

            setDialog({
                open: false,
                brand: null,
            });

            await fetchBrands({ silent: true });

        } catch (err) {
            const message =
                err?.response?.data?.message ||
                err?.response?.data?.detail ||
                "Failed to update brand status.";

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
                        BRANDS
                    </h1>

                    <p className="mt-1 text-sm text-gray-500">
                        Manage football boot brands.
                    </p>
                </div>

                <Button onClick={openCreateForm}>
                    <span className="flex items-center gap-2">
                        <Plus className="h-4 w-4" />
                        Add Brand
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
                        placeholder="Search brands..."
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
                        onClick={() => fetchBrands()}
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
                    {/* Brand table */}
                    <BrandTable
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
                            label="brands"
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
            <BrandForm
                open={formOpen}
                brand={selectedBrand}
                busy={formBusy}
                onClose={closeForm}
                onSubmit={handleFormSubmit}
            />

            {/* Activate / Deactivate confirmation */}
            <ConfirmDialog
                open={dialog.open}
                danger={dialog.brand?.is_active}
                busy={!!busyId}
                title={
                    dialog.brand?.is_active
                        ? "Deactivate this brand?"
                        : "Activate this brand?"
                }
                message={
                    dialog.brand?.is_active
                        ? `Are you sure you want to deactivate ${dialog.brand?.name}?`
                        : `Are you sure you want to activate ${dialog.brand?.name}?`
                }
                confirmLabel={
                    dialog.brand?.is_active
                        ? "Deactivate"
                        : "Activate"
                }
                onCancel={closeStatusDialog}
                onConfirm={confirmStatusChange}
            />
        </div>
    );
};

export default BrandsPage;
