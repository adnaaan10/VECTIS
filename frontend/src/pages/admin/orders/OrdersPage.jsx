import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { Loader2, Search, X } from "lucide-react";

import { getAdminOrders } from "../../../services/AdminOrderService/AdminOrderService";
import OrderTable from "../../../components/admin/orders/OrderTable";
import Pagination from "../../../components/common/Pagination";
import CustomDropdown from "../../../components/common/CustomDropdown";

const PAGE_SIZE = 10;

const ORDER_STATUS_OPTIONS = [
    { value: "ALL", label: "All Order Statuses" },
    { value: "PLACED", label: "Placed" },
    { value: "CONFIRMED", label: "Confirmed" },
    { value: "PROCESSING", label: "Processing" },
    { value: "SHIPPED", label: "Shipped" },
    { value: "DELIVERED", label: "Delivered" },
    { value: "CANCELLED", label: "Cancelled" },
];

const PAYMENT_STATUS_OPTIONS = [
    { value: "ALL", label: "All Payment Statuses" },
    { value: "PENDING", label: "Pending" },
    { value: "PAID", label: "Paid" },
    { value: "FAILED", label: "Failed" },
    { value: "PARTIALLY_REFUNDED", label: "Partially Refunded" },
    { value: "REFUNDED", label: "Refunded" },
];

const SORT_OPTIONS = [
    { value: "-created_at", label: "Newest First" },
    { value: "created_at", label: "Oldest First" },
    { value: "-total_amount", label: "Total: High to Low" },
    { value: "total_amount", label: "Total: Low to High" },
    { value: "order_number", label: "Order Number (A–Z)" },
    { value: "-order_number", label: "Order Number (Z–A)" },
];

const OrdersPage = () => {
    const navigate = useNavigate();

    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [orderStatus, setOrderStatus] = useState("ALL");
    const [paymentStatus, setPaymentStatus] = useState("ALL");
    const [ordering, setOrdering] = useState("-created_at");
    const [page, setPage] = useState(1);
    const [reloadToken, setReloadToken] = useState(0);

    const [rows, setRows] = useState([]);
    const [count, setCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    // Debounce search input
    useEffect(() => {
        const trimmed = search.trim();

        const timer = setTimeout(() => {
            if (trimmed !== debouncedSearch) {
                setLoading(true);
                setError("");
                setDebouncedSearch(trimmed);
                setPage(1);
            }
        }, 400);

        return () => clearTimeout(timer);
    }, [search, debouncedSearch]);

    // Fetch orders with Axios request cancellation for stale/unmounted requests
    useEffect(() => {
        const controller = new AbortController();

        const loadOrders = async () => {
            try {
                const { data } = await getAdminOrders({
                    search: debouncedSearch,
                    orderStatus,
                    paymentStatus,
                    ordering,
                    page,
                    pageSize: PAGE_SIZE,
                    signal: controller.signal,
                });

                const results = data.results || [];
                setRows(results);
                setCount(data.count || 0);
                setError("");

                if (results.length === 0 && page > 1) {
                    setPage(page - 1);
                    return;
                }

                setLoading(false);
            } catch (err) {
                if (axios.isCancel(err) || err?.code === "ERR_CANCELED") {
                    return;
                }

                const message =
                    err?.response?.data?.detail ||
                    err?.response?.data?.message ||
                    err?.response?.data?.order_status?.[0] ||
                    err?.response?.data?.payment_status?.[0] ||
                    "Failed to load orders.";

                setError(message);
                setLoading(false);
            }
        };

        loadOrders();

        return () => controller.abort();
    }, [debouncedSearch, orderStatus, paymentStatus, ordering, page, reloadToken]);

    const handleOrderStatusChange = (value) => {
        if (value === orderStatus) return;
        setLoading(true);
        setError("");
        setOrderStatus(value);
        setPage(1);
    };

    const handlePaymentStatusChange = (value) => {
        if (value === paymentStatus) return;
        setLoading(true);
        setError("");
        setPaymentStatus(value);
        setPage(1);
    };

    const handleOrderingChange = (value) => {
        if (value === ordering) return;
        setLoading(true);
        setError("");
        setOrdering(value);
        setPage(1);
    };

    const handlePageChange = (newPage) => {
        if (newPage < 1 || newPage > totalPages || newPage === page) return;
        setLoading(true);
        setError("");
        setPage(newPage);
    };

    const handleClearSearch = () => {
        setSearch("");
        if (debouncedSearch !== "") {
            setLoading(true);
            setError("");
            setDebouncedSearch("");
            setPage(1);
        }
    };

    const clearFilters = () => {
        const willRefetch =
            debouncedSearch !== "" ||
            orderStatus !== "ALL" ||
            paymentStatus !== "ALL" ||
            ordering !== "-created_at" ||
            page !== 1;

        setSearch("");
        setDebouncedSearch("");
        setOrderStatus("ALL");
        setPaymentStatus("ALL");
        setOrdering("-created_at");
        setPage(1);

        if (willRefetch) {
            setLoading(true);
            setError("");
        }
    };

    const handleRetry = () => {
        setLoading(true);
        setError("");
        setReloadToken((prev) => prev + 1);
    };

    const handleViewOrder = (order) => {
        navigate(`/admin/orders/${order.id}`);
    };

    const hasActiveFilters =
        search.trim() !== "" ||
        orderStatus !== "ALL" ||
        paymentStatus !== "ALL" ||
        ordering !== "-created_at" ||
        page !== 1;

    const totalPages = Math.ceil(count / PAGE_SIZE);

    return (
        <div className="mx-auto max-w-7xl">
            {/* Page heading */}
            <div className="mb-8">
                <h1 className="font-heading text-3xl font-bold tracking-tight text-gray-900">
                    ORDERS
                </h1>

                <p className="mt-1 text-sm text-gray-500">
                    View and manage customer orders.
                </p>
            </div>

            {/* Search, filters, and sorting */}
            <div className="mb-6 flex flex-col gap-4">
                <div className="relative w-full max-w-md">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

                    <input
                        type="text"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search order #, customer, email, or phone..."
                        aria-label="Search orders"
                        className="w-full rounded-sm border border-gray-300 bg-white py-3 pl-9 pr-9 text-sm outline-none focus:border-black"
                    />

                    {search && (
                        <button
                            type="button"
                            onClick={handleClearSearch}
                            aria-label="Clear search"
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <CustomDropdown
                        value={orderStatus}
                        onChange={handleOrderStatusChange}
                        options={ORDER_STATUS_OPTIONS}
                        placeholder="All Order Statuses"
                    />

                    <CustomDropdown
                        value={paymentStatus}
                        onChange={handlePaymentStatusChange}
                        options={PAYMENT_STATUS_OPTIONS}
                        placeholder="All Payment Statuses"
                    />

                    <CustomDropdown
                        value={ordering}
                        onChange={handleOrderingChange}
                        options={SORT_OPTIONS}
                        placeholder="Newest First"
                    />

                    <button
                        type="button"
                        onClick={clearFilters}
                        disabled={!hasActiveFilters}
                        className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-sm px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-gray-500 hover:text-black disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <X className="h-3.5 w-3.5" />
                        Clear Filters
                    </button>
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
                        onClick={handleRetry}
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
                    {/* Orders table */}
                    <OrderTable rows={rows} onViewOrder={handleViewOrder} />

                    {/* Pagination */}
                    <div className="mt-6">
                        <Pagination
                            page={page}
                            totalPages={totalPages}
                            count={count}
                            pageSize={PAGE_SIZE}
                            label="orders"
                            onChange={handlePageChange}
                        />
                    </div>
                </>
            )}
        </div>
    );
};

export default OrdersPage;
