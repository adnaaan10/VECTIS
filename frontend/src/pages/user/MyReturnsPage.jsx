import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    AlertCircle,
    ArrowRight,
    LoaderCircle,
    RefreshCw,
    RotateCcw,
} from "lucide-react";

import AccountLayout from "../../components/user/profile/AccountLayout";
import SmartImage from "../../components/common/SmartImage";
import Pagination from "../../components/common/Pagination";
import orderService from "../../services/orderService/orderService";

const PAGE_SIZE = 10;

const formatDateTime = (value) => {
    if (!value) return "—";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

const formatPrice = (amount) => {
    return `₹${Number(amount || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
};

const extractErrorMessage = (err, fallback) => {
    const data = err?.response?.data;
    if (!data) return fallback;

    if (typeof data === "string") return data.trim() || fallback;
    if (typeof data.detail === "string" && data.detail.trim()) {
        return data.detail.trim();
    }
    if (typeof data.message === "string" && data.message.trim()) {
        return data.message.trim();
    }

    return fallback;
};

const getStatusStyle = (status) => {
    switch (status) {
        case "COMPLETED":
            return "bg-green-50 text-green-700";

        case "APPROVED":
            return "bg-blue-50 text-blue-700";

        case "REJECTED":
            return "bg-red-50 text-red-600";

        case "REQUESTED":
            return "bg-yellow-50 text-yellow-700";

        default:
            return "bg-gray-100 text-gray-600";
    }
};

const StatusBadge = ({ status }) => (
    <span
        className={`inline-block px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${getStatusStyle(status)}`}
    >
        {status?.replaceAll("_", " ") || "UNKNOWN"}
    </span>
);

const MyReturnsPage = () => {
    const [returns, setReturns] = useState([]);
    const [page, setPage] = useState(1);
    const [count, setCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let ignore = false;

        const loadReturnRequests = async () => {
            try {
                const data = await orderService.getMyReturnRequests(
                    page,
                    PAGE_SIZE
                );
                if (ignore) return;

                setReturns(data.results || []);
                setCount(data.count || 0);
                setError("");
            } catch (err) {
                if (ignore) return;

                setReturns([]);
                setCount(0);
                setError(
                    extractErrorMessage(
                        err,
                        "Unable to load your return requests. Please try again."
                    )
                );
            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        };

        loadReturnRequests();

        return () => {
            ignore = true;
        };
    }, [page, reloadKey]);

    const handleRetry = () => {
        setLoading(true);
        setError("");
        setReloadKey((prev) => prev + 1);
    };

    const handlePageChange = (nextPage) => {
        if (nextPage === page) return;
        setLoading(true);
        setError("");
        setPage(nextPage);
    };

    const totalPages = Math.ceil(count / PAGE_SIZE);

    return (
        <AccountLayout
            breadcrumb="My Returns"
            heading="My Returns"
            description="Track your submitted return requests and their current status."
        >
            <div className="pt-6">
                {loading ? (
                    <div className="flex min-h-60 items-center justify-center">
                        <LoaderCircle className="h-7 w-7 animate-spin text-gray-500" />
                    </div>
                ) : error ? (
                    <div className="flex min-h-60 flex-col items-center justify-center text-center">
                        <AlertCircle className="h-8 w-8 text-red-500" />

                        <p className="mt-3 text-sm text-red-600">{error}</p>

                        <button
                            type="button"
                            onClick={handleRetry}
                            className="mt-4 inline-flex items-center gap-2 bg-black px-5 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-gray-800"
                        >
                            <RefreshCw size={14} />
                            Try Again
                        </button>
                    </div>
                ) : returns.length === 0 ? (
                    <div className="flex min-h-60 flex-col items-center justify-center text-center">
                        <RotateCcw className="h-10 w-10 text-gray-400" />

                        <h3 className="mt-4 text-sm font-bold uppercase tracking-wider text-gray-900">
                            No return requests yet
                        </h3>

                        <p className="mt-2 max-w-sm text-sm text-gray-500">
                            You have not submitted any item return requests yet.
                            Eligible delivered items can be returned from your
                            order details.
                        </p>

                        <Link
                            to="/account/orders"
                            className="mt-6 bg-black px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-gray-800"
                        >
                            View My Orders
                        </Link>
                    </div>
                ) : (
                    <>
                        <div className="space-y-6">
                            {returns.map((returnReq) => {
                                const item = returnReq.order_item;

                                return (
                                    <div
                                        key={returnReq.id}
                                        className="border border-gray-200 bg-white"
                                    >
                                        {/* Header */}
                                        <div className="flex flex-col justify-between gap-4 border-b border-gray-200 p-4 sm:flex-row sm:items-center">
                                            <div>
                                                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                    Order Number
                                                </p>

                                                <p className="mt-1 text-sm font-bold text-gray-900">
                                                    {returnReq.order_number || "—"}
                                                </p>

                                                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                                                    <span>
                                                        Requested:{" "}
                                                        {formatDateTime(
                                                            returnReq.created_at
                                                        )}
                                                    </span>
                                                    <span>
                                                        Updated:{" "}
                                                        {formatDateTime(
                                                            returnReq.updated_at
                                                        )}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex flex-col items-start gap-1 sm:items-end">
                                                <span className="text-[9px] font-semibold uppercase tracking-wider text-gray-500">
                                                    Return Status
                                                </span>
                                                <StatusBadge
                                                    status={returnReq.status}
                                                />
                                            </div>
                                        </div>

                                        {/* Order Item & Return Details */}
                                        <div className="p-4">
                                            {item && (
                                                <div className="flex flex-col gap-4 sm:flex-row">
                                                    <div className="h-20 w-20 shrink-0 bg-gray-100">
                                                        <SmartImage
                                                            src={
                                                                item.product_image_url
                                                            }
                                                            alt={
                                                                item.product_name ||
                                                                "Product"
                                                            }
                                                            className="h-full w-full object-contain p-2"
                                                        />
                                                    </div>

                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                            {item.brand_name}
                                                        </p>

                                                        <h3 className="mt-1 text-sm font-bold text-gray-900">
                                                            {item.product_name}
                                                        </h3>

                                                        {item.product_model && (
                                                            <p className="mt-0.5 text-xs text-gray-500">
                                                                {
                                                                    item.product_model
                                                                }
                                                            </p>
                                                        )}

                                                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                                                            <span>
                                                                Size: UK{" "}
                                                                {item.size_uk}
                                                            </span>
                                                            <span>
                                                                Ordered Qty:{" "}
                                                                {item.quantity}
                                                            </span>
                                                            <span>
                                                                Colour:{" "}
                                                                {
                                                                    item.colour_name
                                                                }
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="sm:text-right">
                                                        <p className="text-sm font-bold text-gray-900">
                                                            {formatPrice(
                                                                item.total_price
                                                            )}
                                                        </p>
                                                        <p className="mt-1 text-xs text-gray-500">
                                                            {formatPrice(
                                                                item.unit_price
                                                            )}{" "}
                                                            / item
                                                        </p>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Reason & Optional Image */}
                                            <div className="mt-4 border-t border-gray-100 pt-4">
                                                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                            Return Reason
                                                        </p>
                                                        <p className="mt-1 whitespace-pre-line text-sm text-gray-700">
                                                            {returnReq.reason}
                                                        </p>
                                                    </div>

                                                    {returnReq.image_url && (
                                                        <div className="shrink-0">
                                                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                                Uploaded Image
                                                            </p>
                                                            <a
                                                                href={
                                                                    returnReq.image_url
                                                                }
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="mt-1.5 block h-20 w-20 overflow-hidden border border-gray-200 bg-gray-50 transition-opacity hover:opacity-80"
                                                            >
                                                                <img
                                                                    src={
                                                                        returnReq.image_url
                                                                    }
                                                                    alt="Return submission"
                                                                    className="h-full w-full object-cover"
                                                                />
                                                            </a>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Footer */}
                                        {returnReq.order_id && (
                                            <div className="flex justify-end border-t border-gray-200 p-4">
                                                <Link
                                                    to={`/account/orders/${returnReq.order_id}`}
                                                    className="inline-flex items-center justify-center gap-2 bg-black px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-gray-800"
                                                >
                                                    View Order
                                                    <ArrowRight size={14} />
                                                </Link>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        <div className="mt-8">
                            <Pagination
                                page={page}
                                totalPages={totalPages}
                                count={count}
                                pageSize={PAGE_SIZE}
                                onChange={handlePageChange}
                                label="return requests"
                            />
                        </div>
                    </>
                )}
            </div>
        </AccountLayout>
    );
};

export default MyReturnsPage;
