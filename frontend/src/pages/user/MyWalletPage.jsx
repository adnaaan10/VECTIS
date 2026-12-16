import { useEffect, useState } from "react";
import { LoaderCircle, RefreshCw, Wallet } from "lucide-react";

import AccountLayout from "../../components/user/profile/AccountLayout";
import Pagination from "../../components/common/Pagination";
import walletService from "../../services/WalletService/walletService";

const PAGE_SIZE = 10;

const SOURCE_LABELS = {
    ORDER_PAYMENT: "Order Payment",
    ORDER_CANCELLATION_REFUND: "Order Cancellation Refund",
    ITEM_CANCELLATION_REFUND: "Item Cancellation Refund",
    RETURN_REFUND: "Return Refund",
};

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

const formatCurrency = (amount) => {
    return `₹${Number(amount || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
};

const formatSourceLabel = (source) => {
    if (!source) return "Wallet Transaction";
    return SOURCE_LABELS[source] || source.replaceAll("_", " ");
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

const MyWalletPage = () => {
    const [wallet, setWallet] = useState(null);
    const [walletLoading, setWalletLoading] = useState(true);
    const [walletError, setWalletError] = useState("");
    const [walletReloadKey, setWalletReloadKey] = useState(0);

    const [transactions, setTransactions] = useState([]);
    const [page, setPage] = useState(1);
    const [count, setCount] = useState(0);
    const [txLoading, setTxLoading] = useState(true);
    const [txError, setTxError] = useState("");
    const [txReloadKey, setTxReloadKey] = useState(0);

    useEffect(() => {
        let ignore = false;

        const loadWallet = async () => {
            try {
                const data = await walletService.getWallet();
                if (ignore) return;
                setWallet(data);
                setWalletError("");
            } catch (err) {
                if (ignore) return;
                setWallet(null);
                setWalletError(
                    extractErrorMessage(
                        err,
                        "Unable to load your wallet details. Please try again."
                    )
                );
            } finally {
                if (!ignore) {
                    setWalletLoading(false);
                }
            }
        };

        loadWallet();

        return () => {
            ignore = true;
        };
    }, [walletReloadKey]);

    useEffect(() => {
        let ignore = false;

        const loadTransactions = async () => {
            try {
                const data = await walletService.getWalletTransactions(
                    page,
                    PAGE_SIZE
                );
                if (ignore) return;
                setTransactions(data.results || []);
                setCount(data.count || 0);
                setTxError("");
            } catch (err) {
                if (ignore) return;
                setTransactions([]);
                setCount(0);
                setTxError(
                    extractErrorMessage(
                        err,
                        "Unable to load wallet transactions. Please try again."
                    )
                );
            } finally {
                if (!ignore) {
                    setTxLoading(false);
                }
            }
        };

        loadTransactions();

        return () => {
            ignore = true;
        };
    }, [page, txReloadKey]);

    const handleRetryWallet = () => {
        setWalletLoading(true);
        setWalletError("");
        setWalletReloadKey((prev) => prev + 1);
    };

    const handleRetryTransactions = () => {
        setTxLoading(true);
        setTxError("");
        setTxReloadKey((prev) => prev + 1);
    };

    const handlePageChange = (nextPage) => {
        if (nextPage === page) return;
        setTxLoading(true);
        setTxError("");
        setPage(nextPage);
    };

    const totalPages = Math.ceil(count / PAGE_SIZE);

    return (
        <AccountLayout
            breadcrumb="My Wallet"
            heading="My Wallet"
            description="View your wallet balance and transaction history."
        >
            <div className="pt-6">
                {/* Wallet Summary */}
                <div className="border border-gray-200 bg-gray-50 p-5 sm:p-6">
                    {walletLoading ? (
                        <div className="flex min-h-24 items-center justify-center">
                            <LoaderCircle className="h-6 w-6 animate-spin text-gray-500" />
                        </div>
                    ) : walletError ? (
                        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-gray-700">
                                    Wallet Balance
                                </p>
                                <p className="mt-1 text-sm text-red-600">
                                    {walletError}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={handleRetryWallet}
                                className="inline-flex items-center gap-2 bg-black px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-gray-800"
                            >
                                <RefreshCw size={14} />
                                Try Again
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                            <div>
                                <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                    Available Balance
                                </p>

                                <p className="mt-1 text-3xl font-bold tracking-tight text-gray-900">
                                    {formatCurrency(wallet?.balance)}
                                </p>

                                <p className="mt-2 text-xs text-gray-500">
                                    Use your wallet balance at checkout. Eligible cancellation refunds are credited here.
                                </p>
                            </div>

                            <div className="flex flex-col items-start gap-1 sm:items-end">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                    Wallet Status
                                </span>
                                <span
                                    className={`inline-block px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                                        wallet?.is_active
                                            ? "bg-green-50 text-green-700"
                                            : "bg-red-50 text-red-700"
                                    }`}
                                >
                                    {wallet?.is_active ? "Active" : "Inactive"}
                                </span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Transaction History */}
                <div className="mt-6 border border-gray-200">
                    <div className="flex items-center justify-between gap-4 border-b border-gray-200 bg-gray-50 px-5 py-4">
                        <h3 className="font-heading text-sm font-bold uppercase tracking-wider text-gray-900">
                            Transaction History
                        </h3>

                        {!txLoading && !txError && count > 0 && (
                            <span className="text-xs font-medium text-gray-500">
                                {count} {count === 1 ? "transaction" : "transactions"}
                            </span>
                        )}
                    </div>

                    {txLoading ? (
                        <div className="flex min-h-56 items-center justify-center">
                            <LoaderCircle className="h-7 w-7 animate-spin text-gray-500" />
                        </div>
                    ) : txError ? (
                        <div className="flex min-h-56 flex-col items-center justify-center px-4 text-center">
                            <p className="text-sm text-red-600">{txError}</p>

                            <button
                                type="button"
                                onClick={handleRetryTransactions}
                                className="mt-4 inline-flex items-center gap-2 bg-black px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-gray-800"
                            >
                                <RefreshCw size={14} />
                                Try Again
                            </button>
                        </div>
                    ) : transactions.length === 0 ? (
                        <div className="flex min-h-64 flex-col items-center justify-center px-4 text-center">
                            <Wallet className="h-11 w-11 text-gray-300" />

                            <h4 className="mt-4 font-heading text-lg font-bold uppercase text-gray-900">
                                No Transactions Yet
                            </h4>

                            <p className="mt-2 text-sm text-gray-500">
                                Your wallet credits and order payments will appear here.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="divide-y divide-gray-200">
                                {transactions.map((tx) => {
                                    const isCredit = tx.transaction_type === "CREDIT";

                                    return (
                                        <div
                                            key={tx.id}
                                            className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
                                        >
                                            <div className="min-w-0">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span
                                                        className={`inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                                            isCredit
                                                                ? "bg-green-50 text-green-700"
                                                                : "bg-red-50 text-red-700"
                                                        }`}
                                                    >
                                                        {tx.transaction_type}
                                                    </span>

                                                    <span className="text-sm font-bold text-gray-900">
                                                        {formatSourceLabel(tx.source)}
                                                    </span>
                                                </div>

                                                {tx.description && (
                                                    <p className="mt-1.5 text-xs text-gray-600">
                                                        {tx.description}
                                                    </p>
                                                )}

                                                <p className="mt-1.5 text-[11px] text-gray-500">
                                                    {formatDateTime(tx.created_at)}
                                                </p>
                                            </div>

                                            <div className="shrink-0 sm:text-right">
                                                <p
                                                    className={`text-sm font-bold ${
                                                        isCredit
                                                            ? "text-green-700"
                                                            : "text-red-600"
                                                    }`}
                                                >
                                                    {isCredit ? "+" : "-"}
                                                    {formatCurrency(tx.amount)}
                                                </p>

                                                <p className="mt-1 text-xs text-gray-500">
                                                    Balance: {formatCurrency(tx.balance_after)}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {totalPages > 1 && (
                                <div className="px-5 pb-5">
                                    <Pagination
                                        page={page}
                                        totalPages={totalPages}
                                        count={count}
                                        pageSize={PAGE_SIZE}
                                        onChange={handlePageChange}
                                        label="transactions"
                                    />
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </AccountLayout>
    );
};

export default MyWalletPage;
