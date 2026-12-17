import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Search, X } from "lucide-react";

import { getAdminReturnRequests } from "../../../services/AdminOrderService/AdminOrderService";
import ReturnTable from "../../../components/admin/returns/ReturnTable";
import Pagination from "../../../components/common/Pagination";
import CustomDropdown from "../../../components/common/CustomDropdown";
import { extractErrorMessage } from "../../../utils/errors";

const PAGE_SIZE = 10;

const RETURN_STATUS_OPTIONS = [
    { value: "ALL", label: "All Return Statuses" },
    { value: "REQUESTED", label: "Requested" },
    { value: "APPROVED", label: "Approved" },
    { value: "REJECTED", label: "Rejected" },
    { value: "COMPLETED", label: "Completed" },
];

const SORT_OPTIONS = [
    { value: "-created_at", label: "Newest First" },
    { value: "created_at", label: "Oldest First" },
    { value: "-updated_at", label: "Recently Updated" },
    { value: "status", label: "Status (A–Z)" },
];

const ReturnsPage = () => {
    const navigate = useNavigate();

    const [rows, setRows] = useState([]);
    const [count, setCount] = useState(0);

    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [status, setStatus] = useState("ALL");
    const [ordering, setOrdering] = useState("-created_at");
    const [page, setPage] = useState(1);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadToken, setReloadToken] = useState(0);

    useEffect(() => {
        const trimmed = search.trim();
        if (trimmed === debouncedSearch) {
            return;
        }

        const timer = setTimeout(() => {
            setLoading(true);
            setError("");
            setDebouncedSearch(trimmed);
            setPage(1);
        }, 400);

        return () => clearTimeout(timer);
    }, [search, debouncedSearch]);

    useEffect(() => {
        const controller = new AbortController();
        let steppingBackPage = false;

        async function fetchReturnRequests() {
            try {
                const res = await getAdminReturnRequests({
                    search: debouncedSearch,
                    status,
                    ordering,
                    page,
                    pageSize: PAGE_SIZE,
                    signal: controller.signal,
                });

                if (controller.signal.aborted) {
                    return;
                }

                const data = res?.data || {};
                const results = Array.isArray(data.results) ? data.results : [];

                if (results.length === 0 && page > 1) {
                    steppingBackPage = true;
                    setPage((prev) => Math.max(1, prev - 1));
                    return;
                }

                setRows(results);
                setCount(
                    typeof data.count === "number" ? data.count : results.length
                );
                setError("");
            } catch (err) {
                if (controller.signal.aborted || err?.code === "ERR_CANCELED") {
                    return;
                }

                const message = extractErrorMessage(
                    err,
                    "Failed to load return requests. Please try again."
                );
                setError(message);
                setRows([]);
                setCount(0);
            } finally {
                if (!controller.signal.aborted && !steppingBackPage) {
                    setLoading(false);
                }
            }
        }

        fetchReturnRequests();

        return () => {
            controller.abort();
        };
    }, [debouncedSearch, status, ordering, page, reloadToken]);

    const handleClearSearch = () => {
        const willRefetch = debouncedSearch !== "" || page !== 1;

        setSearch("");
        setDebouncedSearch("");
        setPage(1);

        if (willRefetch) {
            setLoading(true);
            setError("");
        }
    };

    const handleStatusChange = (nextStatus) => {
        if (nextStatus === status && page === 1) {
            return;
        }
        setLoading(true);
        setError("");
        setStatus(nextStatus);
        setPage(1);
    };

    const handleOrderingChange = (nextOrdering) => {
        if (nextOrdering === ordering && page === 1) {
            return;
        }
        setLoading(true);
        setError("");
        setOrdering(nextOrdering);
        setPage(1);
    };

    const handlePageChange = (nextPage) => {
        if (nextPage === page) {
            return;
        }
        setLoading(true);
        setError("");
        setPage(nextPage);
    };

    const clearFilters = () => {
        const willRefetch =
            debouncedSearch !== "" ||
            status !== "ALL" ||
            ordering !== "-created_at" ||
            page !== 1;

        setSearch("");
        setDebouncedSearch("");
        setStatus("ALL");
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

    const handleViewReturn = (returnRequest) => {
        if (!returnRequest?.id) {
            return;
        }
        navigate(`/admin/returns/${returnRequest.id}`);
    };

    const hasActiveFilters =
        search.trim() !== "" ||
        status !== "ALL" ||
        ordering !== "-created_at" ||
        page !== 1;

    const totalPages = Math.ceil(count / PAGE_SIZE);

    return (
        <div className="mx-auto max-w-7xl">
            {/* Page heading */}
            <div className="mb-8">
                <h1 className="font-heading text-3xl font-bold tracking-tight text-gray-900">
                    RETURNS &amp; REFUNDS
                </h1>

                <p className="mt-1 text-sm text-gray-500">
                    Review customer return requests and manage return approvals.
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
                        placeholder="Search order #, customer name, email, or phone..."
                        aria-label="Search return requests"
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
                        value={status}
                        onChange={handleStatusChange}
                        options={RETURN_STATUS_OPTIONS}
                        placeholder="All Return Statuses"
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
                    {/* Return requests table */}
                    <ReturnTable
                        rows={rows}
                        onViewReturn={handleViewReturn}
                    />

                    {/* Pagination */}
                    <div className="mt-6">
                        <Pagination
                            page={page}
                            totalPages={totalPages}
                            count={count}
                            pageSize={PAGE_SIZE}
                            label="return requests"
                            onChange={handlePageChange}
                        />
                    </div>
                </>
            )}
        </div>
    );
};

export default ReturnsPage;
