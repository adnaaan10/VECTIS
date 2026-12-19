
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    MapPin,
    Package,
    CreditCard,
    LoaderCircle,
    AlertCircle,
} from "lucide-react";
import { toast } from "react-toastify";

import AddressSelection from "../../components/user/checkout/AddressSelection";
import AddressForm from "../../components/user/address/AddressForm";
import {
    getAddresses,
    createAddress,
} from "../../services/UserService/addressService";
import checkoutService from "../../services/checkoutService/checkoutService";
import OrderSummary from "../../components/user/checkout/OrderSummary";
import Breadcrumbs from "../../components/common/Breadcrumbs";
import orderService from "../../services/orderService/orderService";
import walletService from "../../services/WalletService/walletService";
import loadRazorpayScript from "../../utils/razorpay";
import PaymentFailedModal from "../../components/user/checkout/PaymentFailedModal";

const extractAddressError = (err, fallback) => {
    const data = err?.response?.data;
    if (!data) return fallback;

    const extractFromValue = (value) => {
        if (typeof value === "string") {
            return value.trim() || null;
        }
        if (Array.isArray(value)) {
            for (const item of value) {
                const extracted = extractFromValue(item);
                if (extracted) return extracted;
            }
            return null;
        }
        if (value && typeof value === "object") {
            for (const key of ["detail", "message", "error", "non_field_errors"]) {
                if (Object.prototype.hasOwnProperty.call(value, key)) {
                    const extracted = extractFromValue(value[key]);
                    if (extracted) return extracted;
                }
            }
            for (const nestedValue of Object.values(value)) {
                const extracted = extractFromValue(nestedValue);
                if (extracted) return extracted;
            }
        }
        return null;
    };

    return extractFromValue(data) || fallback;
};

const CheckoutPage = () => {
    const [addresses, setAddresses] = useState([]);
    const [selectedAddressId, setSelectedAddressId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [summary, setSummary] = useState(null);
    const [summaryLoading, setSummaryLoading] = useState(false);
    const [summaryError, setSummaryError] = useState("");

    const [couponCode, setCouponCode] = useState("");
    const [appliedCoupon, setAppliedCoupon] = useState(null);
    const [couponLoading, setCouponLoading] = useState(false);
    const [couponError, setCouponError] = useState("");

    const navigate = useNavigate();

    const [placingOrder, setPlacingOrder] = useState(false);
    const [orderError, setOrderError] = useState("");
    const [paymentMethod, setPaymentMethod] = useState("COD");

    const [wallet, setWallet] = useState(null);
    const [walletLoading, setWalletLoading] = useState(true);
    const [walletError, setWalletError] = useState("");

    const [verifyingPayment, setVerifyingPayment] = useState(false);
    const [paymentInProgress, setPaymentInProgress] = useState(false);

    const [showPaymentFailedModal, setShowPaymentFailedModal] = useState(false);
    const [failedOrderId, setFailedOrderId] = useState(null);

    const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
    const [creatingAddress, setCreatingAddress] = useState(false);

    const fetchCheckoutSummary = useCallback(async (addressId, couponCode = null) => {
        try {
            setSummaryLoading(true);
            setSummary(null)
            setSummaryError("");

            const data = await checkoutService.getCheckoutSummary(addressId, couponCode);

            setSummary(data);
            return data;
        } catch (err) {
            setSummary(null);

            setSummaryError(
                err.response?.data?.detail ||
                err.response?.data?.cart?.[0] ||
                err.response?.data?.address_id?.[0] ||
                "Unable to load checkout summary."
            );

            return null;
        } finally {
            setSummaryLoading(false);
        }
    }, [])


    const handleApplyCoupon = async (codeOverride = null) => {
        const rawCode =
            typeof codeOverride === "string" ? codeOverride : couponCode;
        const trimmedCode = rawCode.trim().toUpperCase();

        if (!trimmedCode) {
            setCouponError("Please enter a coupon code.");
            return;
        }

        if (!selectedAddressId) {
            setCouponError("Please select a delivery address.");
            return;
        }

        if (typeof codeOverride === "string") {
            setCouponCode(trimmedCode);
        }

        try {
            setCouponLoading(true);
            setCouponError("");

            const data = await checkoutService.getCheckoutSummary(
                selectedAddressId,
                trimmedCode
            );

            setSummary(data);
            setAppliedCoupon(trimmedCode);
            sessionStorage.setItem("checkoutCouponCode", trimmedCode);

        } catch (err) {
            setCouponError(
                err.response?.data?.detail ||
                err.response?.data?.coupon_code ||
                err.response?.data?.coupon_user_per_limit ||
                "Unable to apply coupon."
            );

        } finally {
            setCouponLoading(false);
        }
    };

    const handleRemoveCoupon = async () => {
        try {
            setCouponLoading(true);
            setCouponError("");

            const data = await checkoutService.getCheckoutSummary(
                selectedAddressId
            );

            setSummary(data);
            setAppliedCoupon(null);
            setCouponCode("");
            sessionStorage.removeItem("checkoutCouponCode");

        } catch (err) {
            setCouponError(
                err.response?.data?.detail ||
                "Unable to remove coupon. Please try again."
            );
        } finally {
            setCouponLoading(false);
        }
    };

    const fetchAddresses = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const data = await getAddresses();

            setAddresses(data);

            const defaultAddress = data.find(
                (address) => address.is_default
            );

            const savedAddressId = sessionStorage.getItem("checkoutAddressId");
            const savedCouponCode = sessionStorage.getItem("checkoutCouponCode");

            const savedAddressExists = data.some(
                address => address.id === savedAddressId
            );

            const initialAddressId = savedAddressExists
                ? savedAddressId
                : defaultAddress?.id || data[0]?.id || null;

            setSelectedAddressId(initialAddressId);

            if (initialAddressId) {
                const summaryData = await fetchCheckoutSummary(
                    initialAddressId,
                    savedCouponCode
                );

                if (savedCouponCode && summaryData) {
                    // Coupon is valid
                    setCouponCode(savedCouponCode);
                    setAppliedCoupon(savedCouponCode);

                } else if (savedCouponCode && !summaryData) {
                    // Coupon is invalid
                    sessionStorage.removeItem("checkoutCouponCode");
                    setCouponCode("");
                    setAppliedCoupon(null);

                    // Load checkout summary without coupon
                    await fetchCheckoutSummary(initialAddressId);
                }
            }

        } catch (err) {
            setError(
                err.response?.data?.detail ||
                "Unable to load your saved addresses."
            );
        } finally {
            setLoading(false);
        }
    }, [fetchCheckoutSummary]);

    const handleCouponCodeChange = (value) => {
        setCouponCode(value);
        setCouponError("");
    };

    const handleOpenAddressModal = () => {
        if (
            placingOrder ||
            paymentInProgress ||
            verifyingPayment ||
            creatingAddress
        ) {
            return;
        }

        setIsAddressModalOpen(true);
    };

    const handleCloseAddressModal = () => {
        if (creatingAddress) return;
        setIsAddressModalOpen(false);
    };

    const handleCreateAddress = async (formData) => {
        if (creatingAddress) return;

        setCreatingAddress(true);

        try {
            let createdAddress;

            try {
                createdAddress = await createAddress(formData);
            } catch (err) {
                toast.error(
                    extractAddressError(
                        err,
                        "Unable to save address. Please try again."
                    )
                );
                return;
            }

            if (!createdAddress?.id) {
                console.error(
                    "Unexpected createAddress response:",
                    createdAddress
                );
                toast.error(
                    "Address was created, but its ID could not be retrieved."
                );
                return;
            }

            const newAddressId = createdAddress.id;

            setIsAddressModalOpen(false);
            sessionStorage.setItem("checkoutAddressId", newAddressId);
            setSelectedAddressId(newAddressId);
            toast.success("Address added successfully.");

            try {
                setError("");
                const updatedAddresses = await getAddresses();
                setAddresses(updatedAddresses);
            } catch (refreshErr) {
                setAddresses((prev) =>
                    prev.some((address) => address.id === createdAddress.id)
                        ? prev
                        : [createdAddress, ...prev]
                );
                setError(
                    extractAddressError(
                        refreshErr,
                        "Address was saved, but we couldn't refresh your saved addresses."
                    )
                );
            }

            await fetchCheckoutSummary(newAddressId, appliedCoupon);
        } finally {
            setCreatingAddress(false);
        }
    };



    const handleRazorpayPayment = async (data) => {
        console.log(data)
        setPaymentInProgress(true);
        const isScriptLoaded = await loadRazorpayScript();

        if (!isScriptLoaded) {
            setPaymentInProgress(false);
            setOrderError(
                "Unable to load Razorpay Checkout. Please try again."
            );
            return;
        }

        if (!data.razorpay?.key_id || !data.razorpay?.order_id) {
            setPaymentInProgress(false);
            setOrderError("Invalid payment initialization response.");
            return;
        }


        const options = {
            key: data.razorpay.key_id,
            amount: data.razorpay.amount,
            currency: data.razorpay.currency,
            name: "VECTIS",
            description: `Order ${data.order_number}`,
            order_id: data.razorpay.order_id,

            handler: async function (response) {
                try {
                    setVerifyingPayment(true);
                    setOrderError("");

                    const result = await orderService.verifyRazorpayPayment(
                        data.order_id,
                        {
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_signature: response.razorpay_signature,
                        }
                    );

                    data.result = result

                    // Payment captured, but reservation expired.
                    if (result.order_status === "CANCELLED") {
                        navigate("/order-confirmation/", {
                            state: {
                                order: data,
                                reconciliationRequired: true,
                            },
                        });
                        return;
                    }

                    // Payment successfully verified.
                    navigate("/order-confirmation/", {
                        state: {
                            order: data,
                        },
                    });

                } catch (err) {
                    console.error("Payment verification failed:", err);

                    setOrderError(
                        err.response?.data?.message ||
                        err.response?.data?.payment ||
                        "Payment verification failed. Please check your order details."
                    );
                } finally {
                    setVerifyingPayment(false);
                    setPaymentInProgress(false);
                }
            },

            modal: {
                ondismiss: function () {
                    setPaymentInProgress(false);
                    setOrderError("");

                    setFailedOrderId(data.order_id);
                    setShowPaymentFailedModal(true);
                },
            },

            theme: {
                color: "#000000",
            },
        };

        try {
            const razorpay = new window.Razorpay(options);


            razorpay.on("payment.failed", async function (response) {
                console.log("Razorpay payment failed:", response);

                const paymentId = response.error?.metadata?.payment_id;
                const razorpayOrderId = response.error?.metadata?.order_id;

                const failureMessage =
                    response.error?.description ||
                    "Payment failed. Please try again.";

                setOrderError(failureMessage);

                // Synchronize failure with the backend.
                if (!paymentId || !razorpayOrderId) {
                    console.error("Razorpay failure metadata is missing.");
                    return;
                }

                try {
                    await orderService.markRazorpayPaymentFailed(
                        data.order_id,
                        {
                            razorpay_payment_id: paymentId,
                            razorpay_order_id: razorpayOrderId,
                        }
                    );

                    console.log("Payment failure synchronized successfully.");

                } catch (err) {
                    console.error(
                        "Failed to synchronize payment failure:",
                        err.response?.data || err
                    );

                    setOrderError(
                        "Payment failed, but we couldn't update its status. " +
                        "Please check your order details before retrying."
                    );
                }
            });


            razorpay.open();

        } catch (err) {
            console.error("Razorpay initialization failed:", err);

            setPaymentInProgress(false);
            setOrderError(
                "Unable to open Razorpay Checkout. Please try again."
            );
        }
    };



    const walletBalancePaise = wallet
        ? Math.round(Number(wallet.balance) * 100)
        : 0;
    const orderTotalPaise = summary
        ? Math.round(Number(summary.total_amount) * 100)
        : 0;
    const hasSufficientWalletBalance =
        Boolean(wallet?.is_active) &&
        Boolean(summary) &&
        walletBalancePaise >= orderTotalPaise;
    const walletShortfallPaise = Math.max(
        0,
        orderTotalPaise - walletBalancePaise
    );

    const walletShortfall = walletShortfallPaise / 100;

    const handlePlaceOrder = async () => {
        if (!selectedAddressId) {
            setOrderError("Please select a delivery address.");
            return;
        }

        if (
            !summary ||
            summaryLoading ||
            couponLoading ||
            placingOrder ||
            paymentInProgress ||
            verifyingPayment
        ) {
            return;
        }

        if (paymentMethod === "WALLET") {
            if (walletLoading) {
                setOrderError(
                    "Please wait while we verify your wallet balance."
                );
                return;
            }

            if (walletError || !wallet) {
                setOrderError(
                    "Wallet payment is currently unavailable. Please choose another payment method."
                );
                return;
            }

            if (!wallet.is_active) {
                setOrderError(
                    "Your wallet is currently inactive. Please choose another payment method."
                );
                return;
            }

            if (!hasSufficientWalletBalance) {
                setOrderError(
                    `Insufficient wallet balance. Add ₹${walletShortfall.toFixed(2)} or choose another payment method.`
                );
                return;
            }
        }

        try {
            setPlacingOrder(true);
            setOrderError("");

            const data = await orderService.createOrder(
                selectedAddressId,
                appliedCoupon,
                paymentMethod
            );

            // Clear checkout session data after successful order creation.
            sessionStorage.removeItem("checkoutAddressId");
            sessionStorage.removeItem("checkoutCouponCode");

            if (paymentMethod === "RAZORPAY") {
                await handleRazorpayPayment(data);
                return;
            }

            navigate("/order-confirmation/", {
                state: {
                    order: data,
                },
            });

        } catch (err) {
            setOrderError(
                extractAddressError(
                    err,
                    "Unable to place your order. Please try again."
                )
            );

        } finally {
            setPlacingOrder(false);
        }
    };



    useEffect(() => {
        fetchAddresses();
    }, [fetchAddresses]);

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
                    extractAddressError(err, "Unable to load wallet balance.")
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
    }, []);

    return (
        <main className="min-h-screen bg-white px-4 py-12 sm:px-6 lg:px-10">
            <div className="mx-auto max-w-7xl">

                <div className="mb-10 border-b border-gray-200 pb-6">
                    <Breadcrumbs
                        items={[
                            { label: "Home", to: "/" },
                            { label: "cart", to: "/cart" },
                            { label: "Checkout" },
                        ]}
                    />

                    <h1 className="font-heading text-3xl font-bold uppercase tracking-tight text-gray-900 sm:text-4xl">
                        Checkout
                    </h1>

                    <p className="mt-2 text-sm text-gray-500">
                        Review your order and select your delivery address.
                    </p>
                </div>

                {/* Checkout Steps */}
                <div className="mb-10 grid grid-cols-3 border border-gray-200">
                    <div className="flex items-center justify-center gap-2 border-r border-gray-200 bg-black px-2 py-4 text-white">
                        <MapPin className="h-4 w-4" />
                        <span className="text-[10px] font-bold uppercase tracking-wider sm:text-xs">
                            Address
                        </span>
                    </div>

                    <div className="flex items-center justify-center gap-2 border-r border-gray-200 px-2 py-4 text-gray-400">
                        <Package className="h-4 w-4" />
                        <span className="text-[10px] font-bold uppercase tracking-wider sm:text-xs">
                            Review
                        </span>
                    </div>

                    <div className="flex items-center justify-center gap-2 px-2 py-4 text-gray-400">
                        <CreditCard className="h-4 w-4" />
                        <span className="text-[10px] font-bold uppercase tracking-wider sm:text-xs">
                            Payment
                        </span>
                    </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[1fr_360px]">

                    {/* Address Selection */}
                    <section className="border border-gray-200 p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-heading text-lg font-bold uppercase tracking-wide text-gray-900">
                                    Delivery Address
                                </h2>

                                <p className="mt-2 text-sm text-gray-500">
                                    Select where you want your order delivered.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={handleOpenAddressModal}
                                disabled={
                                    placingOrder ||
                                    paymentInProgress ||
                                    verifyingPayment ||
                                    creatingAddress
                                }
                                className="text-xs font-semibold uppercase tracking-wider text-gray-600 underline underline-offset-4 hover:text-black disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Create Address
                            </button>
                        </div>

                        {error && (
                            <div className="mt-6 flex items-center gap-3 bg-red-50 p-4 text-sm text-red-600">
                                <AlertCircle className="h-5 w-5 shrink-0" />
                                {error}

                                <button
                                    type="button"
                                    onClick={fetchAddresses}
                                    className="ml-auto font-semibold underline"
                                >
                                    Retry
                                </button>
                            </div>
                        )}

                        {loading ? (
                            <div className="flex justify-center py-16">
                                <LoaderCircle className="h-7 w-7 animate-spin text-gray-500" />
                            </div>
                        ) : (
                            <AddressSelection
                                addresses={addresses}
                                selectedAddressId={selectedAddressId}
                                onSelect={(addressId) => {
                                    sessionStorage.setItem("checkoutAddressId", addressId);
                                    setSelectedAddressId(addressId);
                                    fetchCheckoutSummary(addressId, appliedCoupon);
                                }}
                                onAddAddress={handleOpenAddressModal}
                            />
                        )}

                        {/* Payment Method */}
                        <div className="mt-8 border-t border-gray-200 pt-6">
                            <h2 className="font-heading text-lg font-bold uppercase tracking-wide text-gray-900">
                                Payment Method
                            </h2>

                            <p className="mt-2 text-sm text-gray-500">
                                Choose how you want to pay for your order.
                            </p>

                            <div className="mt-5 space-y-3">
                                <label className="flex cursor-pointer items-center gap-3 border border-gray-300 p-4">
                                    <input
                                        type="radio"
                                        name="paymentMethod"
                                        value="COD"
                                        checked={paymentMethod === "COD"}
                                        onChange={(e) => {
                                            setPaymentMethod(e.target.value);
                                            setOrderError("");
                                        }}
                                        className="accent-black"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold">CASH ON DELIVERY (COD)</p>
                                        <p className="mt-1 text-xs text-gray-500">
                                            Pay when your order is delivered.
                                        </p>
                                    </div>
                                </label>

                                <label className="flex cursor-pointer items-center gap-3 border border-gray-300 p-4">
                                    <input
                                        type="radio"
                                        name="paymentMethod"
                                        value="WALLET"
                                        checked={paymentMethod === "WALLET"}
                                        onChange={(e) => {
                                            setPaymentMethod(e.target.value);
                                            setOrderError("");
                                        }}
                                        className="accent-black"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <p className="text-sm font-semibold">VECTIS WALLET</p>
                                            {wallet && (
                                                <span className="text-xs font-semibold text-gray-700">
                                                    Balance: ₹
                                                    {Number(wallet.balance).toLocaleString("en-IN", {
                                                        minimumFractionDigits: 2,
                                                        maximumFractionDigits: 2,
                                                    })}
                                                </span>
                                            )}
                                        </div>
                                        <p
                                            className={`mt-1 text-xs ${
                                                walletLoading
                                                    ? "text-gray-500"
                                                    : walletError ||
                                                        !wallet ||
                                                        !wallet.is_active ||
                                                        (summary && !hasSufficientWalletBalance)
                                                      ? "text-red-600"
                                                      : "text-gray-500"
                                            }`}
                                        >
                                            {walletLoading
                                                ? "Checking wallet balance..."
                                                : walletError || !wallet
                                                    ? walletError || "Unable to load wallet balance."
                                                    : !wallet.is_active
                                                        ? "Your wallet is currently inactive."
                                                        : summaryError
                                                            ? summaryError
                                                            : !summary || summaryLoading
                                                                ? "Waiting for checkout total..."
                                                                : !hasSufficientWalletBalance
                                                                    ? `Insufficient balance (₹${walletShortfall.toFixed(2)} short for this order).`
                                                                    : "Pay instantly using your VECTIS wallet balance."}
                                        </p>
                                    </div>
                                </label>

                                <label className="flex cursor-pointer items-center gap-3 border border-gray-300 p-4">
                                    <input
                                        type="radio"
                                        name="paymentMethod"
                                        value="RAZORPAY"
                                        checked={paymentMethod === "RAZORPAY"}
                                        onChange={(e) => {
                                            setPaymentMethod(e.target.value);
                                            setOrderError("");
                                        }}
                                        className="accent-black"
                                    />
                                    <div>
                                        <p className="text-sm font-semibold">RAZORPAY</p>
                                        <p className="mt-1 text-xs text-gray-500">
                                            UPI, cards and net banking.
                                        </p>
                                    </div>
                                </label>
                            </div>
                        </div>
                    </section>

                    {/* Order Summary - Next Step */}
                    <OrderSummary
                        summary={summary}
                        loading={summaryLoading}
                        summaryError={summaryError}
                        couponCode={couponCode}
                        couponError={couponError}
                        appliedCoupon={appliedCoupon}
                        couponLoading={couponLoading}
                        onApplyCoupon={handleApplyCoupon}
                        onRemoveCoupon={handleRemoveCoupon}
                        onCouponCodeChange={handleCouponCodeChange}
                        onPlaceOrder={handlePlaceOrder}
                        placingOrder={placingOrder}
                        verifyingPayment={verifyingPayment}
                        paymentInProgress={paymentInProgress}
                        orderError={orderError}
                    />
                </div>

                <Link
                    to="/cart"
                    className="mt-8 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-gray-500 hover:text-black"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Cart
                </Link>

            </div>

            <PaymentFailedModal
                isOpen={showPaymentFailedModal}
                onViewOrder={() => {
                    setShowPaymentFailedModal(false);
                    navigate(`/account/orders/${failedOrderId}/`);
                }}
            />

            {isAddressModalOpen && (
                <AddressForm
                    address={null}
                    onSubmit={handleCreateAddress}
                    onCancel={handleCloseAddressModal}
                    submitting={creatingAddress}
                />
            )}
        </main>
    );
};

export default CheckoutPage;
