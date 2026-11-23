
import { useEffect, useState, useCallback, useRef } from "react";
import { toast } from "react-toastify";
import { Loader2, Plus, Search, X } from "lucide-react";

import {
    getSizes,
    createSize,
    updateSize,
    updateSizeStatus,
} from "../../../services/AdminCatalogService/AdminCatalogService";

import SizeTable from "../../../components/admin/catalog/SizeTable";
import SizeForm from "../../../components/admin/catalog/SizeForm";
import Pagination from "../../../components/common/Pagination";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import Button from "../../../components/common/Button";

const PAGE_SIZE = 10;

const SizesPage = () => {
    // Search and pagination
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [page, setPage] = useState(1);

    // Size data
    const [rows, setRows] = useState([]);
    const [count, setCount] = useState(0);

    // Loading and error
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Prevent outdated requests
    const requestId = useRef(0);

    // Form states
    const [formOpen, setFormOpen] = useState(false);
    const [selectedSize, setSelectedSize] = useState(null);
    const [formBusy, setFormBusy] = useState(false);

    // Status confirmation
    const [busyId, setBusyId] = useState(null);
    const [dialog, setDialog] = useState({
        open: false,
        size: null,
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

    // Fetch sizes
    const fetchSizes = useCallback(async ({ silent = false } = {}) => {
        const currentRequest = ++requestId.current;

        if (!silent) {
            setLoading(true);
        }

        setError("");

        try {
            const { data } = await getSizes({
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
                "Failed to load sizes.";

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

        fetchSizes();
    }, [search, debouncedSearch, fetchSizes]);

    // Open create form
    const openCreateForm = () => {
        setSelectedSize(null);
        setFormOpen(true);
    };

    // Open edit form
    const openEditForm = (size) => {
        setSelectedSize(size);
        setFormOpen(true);
    };

    // Close form
    const closeForm = () => {
        if (formBusy) return;

        setFormOpen(false);
        setSelectedSize(null);
    };

    // Create or update size
    const handleFormSubmit = async (sizeUk) => {
        if (formBusy) return;

        setFormBusy(true);

        try {
            const response = selectedSize
                ? await updateSize(selectedSize.id, sizeUk)
                : await createSize(sizeUk);

            toast.success(
                response.data.message ||
                `Size ${selectedSize ? "updated" : "created"} successfully.`
            );

            setFormOpen(false);
            setSelectedSize(null);

            // Return to first page after creating
            if (!selectedSize && page !== 1) {
                setPage(1);
            } else {
                await fetchSizes({ silent: true });
            }

        } catch (err) {
            const data = err?.response?.data;

            const message =
                data?.detail ||
                data?.message ||
                data?.size_uk?.[0] ||
                "Failed to save size.";

            toast.error(message);
        } finally {
            setFormBusy(false);
        }
    };

    // Open status confirmation
    const openStatusDialog = (size) => {
        setDialog({
            open: true,
            size,
        });
    };

    // Close status confirmation
    const closeStatusDialog = () => {
        if (busyId) return;

        setDialog({
            open: false,
            size: null,
        });
    };

    // Activate / deactivate size
    const confirmStatusChange = async () => {
        const size = dialog.size;

        if (!size || busyId) return;

        const newStatus = !size.is_active;

        setBusyId(size.id);

        try {
            const { data } = await updateSizeStatus(
                size.id,
                newStatus
            );

            toast.success(
                data.message || "Size status updated successfully."
            );

            setDialog({
                open: false,
                size: null,
            });

            await fetchSizes({ silent: true });

        } catch (err) {
            const message =
                err?.response?.data?.message ||
                err?.response?.data?.detail ||
                "Failed to update size status.";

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
                        SIZES
                    </h1>

                    <p className="mt-1 text-sm text-gray-500">
                        Manage UK football boot sizes.
                    </p>
                </div>

                <Button onClick={openCreateForm}>
                    <span className="flex items-center gap-2">
                        <Plus className="h-4 w-4" />
                        Add Size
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
                        placeholder="Search sizes..."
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
                        onClick={() => fetchSizes()}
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
                    {/* Size table */}
                    <SizeTable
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
                            label="sizes"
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
            <SizeForm
                open={formOpen}
                size={selectedSize}
                busy={formBusy}
                onClose={closeForm}
                onSubmit={handleFormSubmit}
            />

            {/* Activate / Deactivate confirmation */}
            <ConfirmDialog
                open={dialog.open}
                danger={dialog.size?.is_active}
                busy={!!busyId}
                title={
                    dialog.size?.is_active
                        ? "Deactivate this size?"
                        : "Activate this size?"
                }
                message={
                    dialog.size?.is_active
                        ? `Are you sure you want to deactivate UK ${dialog.size?.size_uk}?`
                        : `Are you sure you want to activate UK ${dialog.size?.size_uk}?`
                }
                confirmLabel={
                    dialog.size?.is_active
                        ? "Deactivate"
                        : "Activate"
                }
                onCancel={closeStatusDialog}
                onConfirm={confirmStatusChange}
            />
        </div>
    );
};

export default SizesPage;
