import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Package, ArrowRight, RefreshCw,LoaderCircle } from "lucide-react";

import AccountLayout from "../../components/user/profile/AccountLayout";
import SmartImage from "../../components/common/SmartImage";
import Pagination from "../../components/common/Pagination";

import orderService from "../../services/orderService/orderService";
import { extractErrorMessage } from "../../utils/errors";

const PAGE_SIZE = 10;

const formatDate = (date) => {
    return new Date(date).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const formatPrice = (amount) => {
    return `₹${Number(amount).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
};

const getStatusStyle = (status) => {
    switch (status) {
        case "DELIVERED":
        case "PAID":
            return "bg-green-50 text-green-700";

        case "CANCELLED":
        case "FAILED":
            return "bg-red-50 text-red-600";

        case "SHIPPED":
            return "bg-blue-50 text-blue-700";

        case "PENDING":
        case "PLACED":
        case "CONFIRMED":
        case "PROCESSING":
            return "bg-yellow-50 text-yellow-700";

        default:
            return "bg-gray-100 text-gray-600";
    }
};

const StatusBadge = ({ status }) => (
    <span
        className={`inline-block px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${getStatusStyle(status)}`}
    >
        {status?.replaceAll("_", " ")}
    </span>
);

const MyOrdersPage = () => {
    const [orders, setOrders] = useState([]);
    const [page, setPage] = useState(1);
    const [count, setCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchOrders = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data = await orderService.getMyOrders(page, PAGE_SIZE);

            setOrders(data.results || []);
            setCount(data.count || 0);
        } catch (err) {
            setError(
                extractErrorMessage(
                    err,
                    "Unable to load your orders. Please try again."
                )
            );
        } finally {
            setLoading(false);
        }
    }, [page]);

    useEffect(() => {
        fetchOrders();
    }, [fetchOrders]);

    const totalPages = Math.ceil(count / PAGE_SIZE);

    return (
        <AccountLayout
            breadcrumb="My Orders"
            heading="My Orders"
            description="View and track your purchases."
        >
            <div className="pt-6">

                {loading ? (
                    <div className="flex min-h-60 items-center justify-center">
                        <LoaderCircle className="h-7 w-7 animate-spin text-gray-500" />
                    </div>
                ) : error ? (
                    <div className="flex min-h-60 flex-col items-center justify-center text-center">
                        <p className="text-sm text-red-600">{error}</p>

                        <button
                            type="button"
                            onClick={fetchOrders}
                            className="mt-4 inline-flex items-center gap-2 bg-black px-5 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-gray-800"
                        >
                            <RefreshCw size={14} />
                            Try Again
                        </button>
                    </div>
                ) : orders.length === 0 ? (
                    <div className="flex min-h-72 flex-col items-center justify-center text-center">
                        <Package className="h-12 w-12 text-gray-300" />

                        <h3 className="mt-4 font-heading text-lg font-bold uppercase">
                            No Orders Yet
                        </h3>

                        <p className="mt-2 text-sm text-gray-500">
                            You haven't placed any orders yet.
                        </p>

                        <Link
                            to="/boots"
                            className="mt-6 bg-black px-6 py-3 text-xs font-bold uppercase tracking-widest text-white hover:bg-gray-800"
                        >
                            Explore Boots
                        </Link>
                    </div>
                ) : (
                    <>
                        <div className="space-y-5">
                            {orders.map((order) => (
                                <div
                                    key={order.id}
                                    className="border border-gray-200"
                                >
                                    {/* Order header */}
                                    <div className="flex flex-col justify-between gap-4 border-b border-gray-200 bg-gray-50 p-4 sm:flex-row sm:items-center">
                                        <div>
                                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                Order Number
                                            </p>

                                            <p className="mt-1 text-sm font-bold text-gray-900">
                                                {order.order_number}
                                            </p>

                                            <p className="mt-1 text-xs text-gray-500">
                                                Placed on {formatDate(order.created_at)}
                                            </p>
                                        </div>

                                        <div className="flex flex-wrap gap-2">
                                            <div className="flex flex-wrap gap-4">
                                                <div className="flex flex-col gap-1">
                                                    <span className="text-[9px] font-semibold uppercase tracking-wider text-gray-500">
                                                        Order Status
                                                    </span>
                                                    <StatusBadge status={order.order_status} />
                                                </div>

                                                <div className="flex flex-col gap-1">
                                                    <span className="text-[9px] font-semibold uppercase tracking-wider text-gray-500">
                                                        Payment Status
                                                    </span>
                                                    <StatusBadge status={order.payment_status} />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Order items */}
                                    <div className="divide-y divide-gray-100 px-4">
                                        {order.items?.map((item) => (
                                            <div
                                                key={item.id}
                                                className="flex items-center gap-4 py-4"
                                            >
                                                <div className="h-20 w-20 shrink-0 bg-gray-100">
                                                    <SmartImage
                                                        src={item.product_image_url}
                                                        alt={item.product_name}
                                                        className="h-full w-full object-contain p-2"
                                                    />
                                                </div>

                                                <div className="min-w-0 flex-1">
                                                    <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                        {item.brand_name}
                                                    </p>

                                                    <h3 className="mt-1 truncate text-sm font-bold text-gray-900">
                                                        {item.product_name}
                                                    </h3>

                                                    <p className="mt-1 text-xs text-gray-500">
                                                        Size UK {item.size_uk} · Qty {item.quantity}
                                                    </p>

                                                    <p className="mt-1 text-xs font-semibold text-gray-800">
                                                        {formatPrice(item.total_price)}
                                                    </p>

                                                    {item.item_status === "CANCELLED" && (
                                                        <p className="mt-1 text-[10px] font-bold uppercase text-red-600">
                                                            Item Cancelled
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Order footer */}
                                    <div className="flex flex-col justify-between gap-4 border-t border-gray-200 p-4 sm:flex-row sm:items-center">
                                        <div>
                                            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                                Order Total
                                            </p>

                                            <p className="mt-1 text-lg font-bold text-gray-900">
                                                {formatPrice(order.total_amount)}
                                            </p>
                                        </div>

                                        <Link
                                            to={`/account/orders/${order.id}`}
                                            className="inline-flex items-center justify-center gap-2 bg-black px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-gray-800"
                                        >
                                            View Details
                                            <ArrowRight size={14} />
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="mt-8">
                            <Pagination
                                page={page}
                                totalPages={totalPages}
                                count={count}
                                pageSize={PAGE_SIZE}
                                onChange={setPage}
                                label="orders"
                            />
                        </div>
                    </>
                )}
            </div>
        </AccountLayout>
    );
};

export default MyOrdersPage;
