
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowLeft,
    MapPin,
    Package,
    CreditCard,
    LoaderCircle,
    AlertCircle,
} from "lucide-react";

import AddressSelection from "../../components/user/checkout/AddressSelection";
import { getAddresses } from "../../services/UserService/addressService";
import checkoutService from "../../services/checkoutService/checkoutService";
import OrderSummary from "../../components/user/checkout/OrderSummary";
import Breadcrumbs from "../../components/common/Breadcrumbs";

const CheckoutPage = () => {
    const [addresses, setAddresses] = useState([]);
    const [selectedAddressId, setSelectedAddressId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [summary,setSummary] = useState(null);
    const [summaryLoading,setSummaryLoading] = useState(false);
    const [summaryError,setSummaryError] = useState("");

    const [couponCode, setCouponCode] = useState("");
    const [appliedCoupon, setAppliedCoupon] = useState(null);
    const [couponLoading, setCouponLoading] = useState(false);
    const [couponError, setCouponError] = useState("");

    const fetchCheckoutSummary = useCallback(async (addressId,couponCode = null) => {
        try {
            setSummaryLoading(true);
            setSummary(null)
            setSummaryError("");

            const data = await checkoutService.getCheckoutSummary(addressId,couponCode);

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
    },[])


    const handleApplyCoupon = async () => {
        const trimmedCode = couponCode.trim().toUpperCase();

        if (!trimmedCode) {
            setCouponError("Please enter a coupon code.");
            return;
        }

        if (!selectedAddressId) {
            setCouponError("Please select a delivery address.");
            return;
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


    useEffect(() => {
        fetchAddresses();
    }, [fetchAddresses]);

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

                            <Link
                                to="/account/addresses/"
                                className="text-xs font-semibold uppercase tracking-wider text-gray-600 underline underline-offset-4 hover:text-black"
                            >
                                Manage Addresses
                            </Link>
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
                                    fetchCheckoutSummary(addressId,appliedCoupon);
                                }}
                            />
                        )}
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
        </main>
    );
};

export default CheckoutPage;
