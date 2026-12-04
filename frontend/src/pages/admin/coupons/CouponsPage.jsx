import { useEffect, useState, useCallback, useRef } from "react";
import { toast } from "react-toastify";
import { Loader2, Plus, Search, X } from "lucide-react";

import {
    getCoupons,
    createCoupon,
    updateCoupon,
    updateCouponStatus,
    couponDelete,
} from "../../../services/AdminCouponService/AdminCouponService";

import CouponTable from "../../../components/admin/coupons/CouponTable";
import CouponForm from "../../../components/admin/coupons/CouponForm";
import Pagination from "../../../components/common/Pagination";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import Button from "../../../components/common/Button";

const PAGE_SIZE = 10;

const CouponsPage = () => {
    // Search and pagination
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [page, setPage] = useState(1);
    const [couponView, setCouponView] = useState("active");

    // Coupon data
    const [rows, setRows] = useState([]);
    const [count, setCount] = useState(0);

    // Loading and error
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Prevent outdated requests
    const requestId = useRef(0);

    // Form states
    const [formOpen, setFormOpen] = useState(false);
    const [selectedCoupon, setSelectedCoupon] = useState(null);
    const [formBusy, setFormBusy] = useState(false);

    // Action loading
    const [busyId, setBusyId] = useState(null);

    // Status confirmation
    const [statusDialog, setStatusDialog] = useState({
        open: false,
        coupon: null,
    });

    // Delete confirmation
    const [deleteDialog, setDeleteDialog] = useState({
        open: false,
        coupon: null,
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

    // Fetch coupons
    const fetchCoupons = useCallback(async ({ silent = false } = {}) => {
        const currentRequest = ++requestId.current;

        if (!silent) {
            setLoading(true);
        }

        setError("");

        try {
            const { data } = await getCoupons({
                search: debouncedSearch,
                page,
                isDeleted: couponView === "deleted",
            });

            if (currentRequest !== requestId.current) return;

            const results = data.results || [];

            setRows(results);
            setCount(data.count || 0);

            // Handle empty page after filtering or deletion
            if (results.length === 0 && page > 1) {
                setPage(page - 1);
            }
        } catch (err) {
            if (currentRequest !== requestId.current) return;

            const message =
                err?.response?.data?.detail ||
                err?.response?.data?.message ||
                "Failed to load coupons.";

            setError(message);
            toast.error(message);
        } finally {
            if (currentRequest === requestId.current) {
                setLoading(false);
            }
        }
    }, [debouncedSearch, page,couponView]);

    // Fetch after search debounce
    useEffect(() => {
        if (search.trim() !== debouncedSearch) return;

        fetchCoupons();
    }, [search, debouncedSearch, fetchCoupons]);

    // Open create form
    const openCreateForm = () => {
        setSelectedCoupon(null);
        setFormOpen(true);
    };

    // Open edit form
    const openEditForm = (coupon) => {
        setSelectedCoupon(coupon);
        setFormOpen(true);
    };

    // Close form
    const closeForm = () => {
        if (formBusy) return;

        setFormOpen(false);
        setSelectedCoupon(null);
    };

    // Create or update coupon
    const handleFormSubmit = async (couponData) => {
        if (formBusy) return;

        setFormBusy(true);

        try {
            const response = selectedCoupon
                ? await updateCoupon(selectedCoupon.id, couponData)
                : await createCoupon(couponData);

            toast.success(
                response.data.message ||
                `Coupon ${selectedCoupon ? "updated" : "created"} successfully.`
            );

            setFormOpen(false);
            setSelectedCoupon(null);

            await fetchCoupons({ silent: true });

        } catch (err) {
            const data = err?.response?.data;

            const message =
                data?.detail ||
                data?.message ||
                data?.code?.[0] ||
                data?.discount_type?.[0] ||
                data?.discount_value?.[0] ||
                data?.minimum_order_amount?.[0] ||
                data?.maximum_discount?.[0] ||
                data?.start_date?.[0] ||
                data?.expiry_date?.[0] ||
                data?.total_usage_limit?.[0] ||
                data?.per_user_limit?.[0] ||
                data?.non_field_errors?.[0] ||
                "Failed to save coupon.";

            toast.error(message);
        } finally {
            setFormBusy(false);
        }
    };

    // Open status confirmation
    const openStatusDialog = (coupon) => {
        setStatusDialog({
            open: true,
            coupon,
        });
    };

    // Close status confirmation
    const closeStatusDialog = () => {
        if (busyId) return;

        setStatusDialog({
            open: false,
            coupon: null,
        });
    };

    // Activate / deactivate coupon
    const confirmStatusChange = async () => {
        const coupon = statusDialog.coupon;

        if (!coupon || busyId) return;

        const newStatus = !coupon.is_active;

        setBusyId(coupon.id);

        try {
            const { data } = await updateCouponStatus(
                coupon.id,
                newStatus
            );

            toast.success(
                data.message || "Coupon status updated successfully."
            );

            setStatusDialog({
                open: false,
                coupon: null,
            });

            await fetchCoupons({ silent: true });

        } catch (err) {
            const message =
                err?.response?.data?.message ||
                err?.response?.data?.detail ||
                "Failed to update coupon status.";

            toast.error(message);
        } finally {
            setBusyId(null);
        }
    };

    // Open delete confirmation
    const openDeleteDialog = (coupon) => {
        setDeleteDialog({
            open: true,
            coupon,
        });
    };

    // Close delete confirmation
    const closeDeleteDialog = () => {
        if (busyId) return;

        setDeleteDialog({
            open: false,
            coupon: null,
        });
    };

    // Soft delete coupon
    const confirmDelete = async () => {
        const coupon = deleteDialog.coupon;

        if (!coupon || busyId) return;

        setBusyId(coupon.id);

        try {
            const { data } = await couponDelete(coupon.id);

            toast.success(
                data.message || "Coupon deleted successfully."
            );

            setDeleteDialog({
                open: false,
                coupon: null,
            });

            await fetchCoupons({ silent: true });

        } catch (err) {
            const message =
                err?.response?.data?.message ||
                err?.response?.data?.detail ||
                "Failed to delete coupon.";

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
                        COUPONS
                    </h1>

                    <p className="mt-1 text-sm text-gray-500">
                        Manage discount coupons and promotions.
                    </p>
                </div>

                {couponView === "active" && (
                    <Button onClick={openCreateForm}>
                        <span className="flex items-center gap-2">
                            <Plus className="h-4 w-4" />
                            Add Coupon
                        </span>
                    </Button>
                )}
            </div>

            {/* Coupon views */}
            <div className="mb-6 flex items-center gap-6 border-b border-gray-200">
                <button
                    type="button"
                    onClick={() => {
                        setCouponView("active");
                        setPage(1);
                    }}
                    className={`border-b-2 pb-3 text-sm font-semibold ${
                        couponView === "active"
                            ? "border-black text-black"
                            : "border-transparent text-gray-500 hover:text-black"
                    }`}
                >
                    Active Coupons
                </button>

                <button
                    type="button"
                    onClick={() => {
                        setCouponView("deleted");
                        setPage(1);
                    }}
                    className={`border-b-2 pb-3 text-sm font-semibold ${
                        couponView === "deleted"
                            ? "border-black text-black"
                            : "border-transparent text-gray-500 hover:text-black"
                    }`}
                >
                    Deleted Coupons
                </button>
            </div>

            {/* Search */}
            <div className="mb-6 flex flex-wrap items-center gap-3">
                <div className="relative w-full max-w-sm">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

                    <input
                        type="text"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search coupons..."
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
                        onClick={() => fetchCoupons()}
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
                    {/* Coupon table */}
                    <CouponTable
                        rows={rows}
                        busyId={busyId}
                        onEdit={openEditForm}
                        onToggleStatus={openStatusDialog}
                        onDelete={openDeleteDialog}
                        isDeleted={couponView === "deleted"}
                    />

                    {/* Pagination */}
                    <div className="mt-6">
                        <Pagination
                            page={page}
                            totalPages={totalPages}
                            count={count}
                            pageSize={PAGE_SIZE}
                            label="coupons"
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
            <CouponForm
                open={formOpen}
                coupon={selectedCoupon}
                busy={formBusy}
                onClose={closeForm}
                onSubmit={handleFormSubmit}
            />

            {/* Activate / Deactivate confirmation */}
            <ConfirmDialog
                open={statusDialog.open}
                danger={statusDialog.coupon?.is_active}
                busy={!!busyId}
                title={
                    statusDialog.coupon?.is_active
                        ? "Deactivate this coupon?"
                        : "Activate this coupon?"
                }
                message={
                    statusDialog.coupon?.is_active
                        ? `Are you sure you want to deactivate ${statusDialog.coupon?.code}?`
                        : `Are you sure you want to activate ${statusDialog.coupon?.code}?`
                }
                confirmLabel={
                    statusDialog.coupon?.is_active
                        ? "Deactivate"
                        : "Activate"
                }
                onCancel={closeStatusDialog}
                onConfirm={confirmStatusChange}
            />

            {/* Delete confirmation */}
            <ConfirmDialog
                open={deleteDialog.open}
                danger={true}
                busy={!!busyId}
                title="Delete this coupon?"
                message={`Are you sure you want to delete ${deleteDialog.coupon?.code}? This coupon will no longer be available.`}
                confirmLabel="Delete"
                onCancel={closeDeleteDialog}
                onConfirm={confirmDelete}
            />
        </div>
    );
};

export default CouponsPage;
