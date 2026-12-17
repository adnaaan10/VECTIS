import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    ShoppingBag,
    Trash2,
    Minus,
    Plus,
    ArrowRight,
    LoaderCircle,
    AlertCircle,
} from "lucide-react";
import { useCart } from "../../context/CartContext";

import cartService from "../../services/CartService/cartService";
import SmartImage from "../../components/common/SmartImage";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import Breadcrumbs from "../../components/common/Breadcrumbs";
import { extractErrorMessage } from "../../utils/errors";


const CartPage = () => {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isUnauthenticated, setIsUnauthenticated] = useState(false);
    const [updatingItem, setUpdatingItem] = useState(null);
    const [removingItem, setRemovingItem] = useState(null);
    const [clearingCart, setClearingCart] = useState(false);
    const [showClearDialog, setShowClearDialog] = useState(false);

    const { cart, fetchCart } = useCart();

    

    const loadCart = async () => {
        try {
            setLoading(true);
            setError("");
            setIsUnauthenticated(false);

            await fetchCart();
        } catch (err) {
            if (err.response?.status === 401) {
                setIsUnauthenticated(true);
            } else {
                setError(
                    extractErrorMessage(
                        err,
                        "Unable to load your cart. Please try again."
                    )
                );
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadCart();
    }, []);

    const handleQuantityChange = async (item, newQuantity) => {
        if (newQuantity < 1 || newQuantity > 10) return;

        if (newQuantity > item.variant.available_stock) return;

        try {
            setUpdatingItem(item.id);
            setError("");

            await cartService.updateCartItem(item.id, newQuantity);
            await fetchCart();

        } catch (err) {
            setError(
                extractErrorMessage(err, "Unable to update quantity.")
            );
        } finally {
            setUpdatingItem(null);
        }
    };

    const handleRemoveItem = async (itemId) => {
        try {
            setRemovingItem(itemId);
            setError("");

            await cartService.removeCartItem(itemId);
            await fetchCart();
        } catch (err) {
            setError(
                extractErrorMessage(err, "Unable to remove item.")
            );
        } finally {
            setRemovingItem(null);
        }
    };

    const handleClearCart = async () => {
        try {
            setClearingCart(true);
            setError("");

            await cartService.clearCart();
            await fetchCart();
            setShowClearDialog(false);
        } catch (err) {
            setError(
                extractErrorMessage(err, "Unable to clear your cart.")
            );
        } finally {
            setClearingCart(false);
        }
    };

    if (loading) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <LoaderCircle className="h-8 w-8 animate-spin text-gray-500" />
            </div>
        );
    }


    if (isUnauthenticated) {
        return (
            <div className="mx-auto flex min-h-[60vh] max-w-7xl flex-col items-center justify-center px-6 text-center">
                <ShoppingBag className="mb-5 h-16 w-16 text-gray-300" />

                <h2 className="font-heading text-xl font-bold uppercase tracking-wide text-gray-900">
                    Login Required
                </h2>

                <p className="mt-2 max-w-sm text-sm text-gray-500">
                    Please log in to view your cart and manage your selected football boots.
                </p>

                <Link
                    to="/login"
                    className="mt-8 flex items-center gap-3 bg-black px-8 py-4 text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-gray-800"
                >
                    Login to Continue
                    <ArrowRight className="h-4 w-4" />
                </Link>
            </div>
        );
    }

    if (error && !cart) {
        return (
            <div className="mx-auto flex min-h-[60vh] max-w-7xl flex-col items-center justify-center px-6 text-center">
                <AlertCircle className="mb-4 h-10 w-10 text-red-500" />

                <h2 className="text-lg font-bold text-gray-900">
                    Something went wrong
                </h2>

                <p className="mt-2 text-sm text-gray-500">
                    {error}
                </p>

                <button
                    onClick={loadCart}
                    className="mt-6 bg-black px-6 py-3 text-xs font-bold uppercase tracking-widest text-white"
                >
                    Try Again
                </button>
            </div>
        );
    }

    const items = cart?.items || [];
    const subtotal = Number(cart?.subtotal || 0);

    const formatPrice = (price) =>
        `₹${Number(price || 0).toLocaleString("en-IN")}`;

    return (
        <main className="min-h-screen bg-white px-4 py-12 sm:px-6 lg:px-10">
            <div className="mx-auto max-w-7xl">

                {/* Page Header */}
                <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-gray-200 pb-6">

                    <div>
                        <Breadcrumbs
                            items={[
                                { label: "Home", to: "/" },
                                { label: "cart" },
                            ]}
                        />

                        <h1 className="font-heading text-3xl font-bold uppercase tracking-tight text-gray-900 sm:text-4xl">
                            Your Cart
                        </h1>

                        <p className="mt-2 text-sm text-gray-500">
                            {items.length} {items.length === 1 ? "item" : "items"} in your cart
                        </p>
                    </div>

                    {items.length > 0 && (
                        <button
                            onClick={() => setShowClearDialog(true)}
                            disabled={clearingCart}
                            className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-gray-500 transition-colors hover:text-red-600 disabled:opacity-50"
                        >
                            <Trash2 className="h-4 w-4" />
                            Clear Cart
                        </button>
                    )}
                </div>

                {/* Error Message */}
                {error && (
                    <div className="mb-6 flex items-center gap-3 border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                        <AlertCircle className="h-5 w-5 shrink-0" />
                        {error}
                    </div>
                )}

                {/* Empty Cart */}
                {items.length === 0 ? (
                    <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">

                        <ShoppingBag className="h-16 w-16 text-gray-300" />

                        <h2 className="mt-6 font-heading text-xl font-bold uppercase tracking-wide text-gray-900">
                            Your Cart is Empty
                        </h2>

                        <p className="mt-2 max-w-sm text-sm text-gray-500">
                            Looks like you haven't added any football boots yet.
                            Explore our collection and find your perfect pair.
                        </p>

                        <Link
                            to="/boots"
                            className="mt-8 flex items-center gap-3 bg-black px-8 py-4 text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-gray-800"
                        >
                            Explore Boots
                            <ArrowRight className="h-4 w-4" />
                        </Link>
                    </div>
                ) : (

                    /* Cart Content */
                    <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[1fr_360px]">

                        {/* Cart Items */}
                        <section className="space-y-6">

                            {items.map((item) => {
                                const isUpdating = updatingItem === item.id;
                                const isRemoving = removingItem === item.id;

                                const unitPrice = Number(item.variant.final_price);
                                const maxQuantity = Math.min(
                                    10,
                                    item.variant.available_stock
                                );

                                return (
                                    <article
                                        key={item.id}
                                        className="flex flex-col gap-5 border-b border-gray-200 pb-6 sm:flex-row"
                                    >
                                        {/* Product Image */}
                                        <Link
                                            to={`/product/${item.product.id}`}
                                            className="block aspect-square w-full shrink-0 overflow-hidden bg-neutral-100 sm:w-36"
                                        >
                                            <SmartImage
                                                src={item.colour.image_url}
                                                alt={item.product.name}
                                                label={item.product.name}
                                                className="h-full w-full object-contain p-4"
                                            />
                                        </Link>

                                        {/* Product Details */}
                                        <div className="flex flex-1 flex-col justify-between gap-4">

                                            <div>
                                                <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                                                    {item.product.brand_name}
                                                </p>

                                                <Link
                                                    to={`/product/${item.product.id}`}
                                                    className="mt-2 block font-heading text-lg font-bold text-gray-900 hover:text-gray-600"
                                                >
                                                    {item.product.name}
                                                </Link>

                                                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-gray-500">
                                                    <span>
                                                        Colour: {item.colour.colour_name}
                                                    </span>

                                                    <span>
                                                        UK Size: {item.variant.size.size_uk}
                                                    </span>
                                                </div>

                                                <p className="mt-3 text-sm font-bold text-gray-900">
                                                    {formatPrice(unitPrice)}
                                                </p>
                                            </div>

                                            <div className="flex flex-wrap items-center justify-between gap-4">

                                                {/* Quantity Controls */}
                                                <div className="flex h-10 items-center border border-gray-200">

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleQuantityChange(
                                                                item,
                                                                item.quantity - 1
                                                            )
                                                        }
                                                        disabled={
                                                            isUpdating ||
                                                            isRemoving ||
                                                            item.quantity <= 1
                                                        }
                                                        className="flex h-full w-10 items-center justify-center text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-30"
                                                        aria-label="Decrease quantity"
                                                    >
                                                        <Minus className="h-3.5 w-3.5" />
                                                    </button>

                                                    <span className="w-9 text-center text-sm font-semibold">
                                                        {isUpdating ? (
                                                            <LoaderCircle className="mx-auto h-4 w-4 animate-spin" />
                                                        ) : (
                                                            item.quantity
                                                        )}
                                                    </span>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleQuantityChange(
                                                                item,
                                                                item.quantity + 1
                                                            )
                                                        }
                                                        disabled={
                                                            isUpdating ||
                                                            isRemoving ||
                                                            item.quantity >= maxQuantity
                                                        }
                                                        className="flex h-full w-10 items-center justify-center text-gray-600 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-30"
                                                        aria-label="Increase quantity"
                                                    >
                                                        <Plus className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>

                                                {/* Item Subtotal and Remove */}
                                                <div className="flex items-center gap-5">
                                                    <p className="text-sm font-bold text-gray-900">
                                                        {formatPrice(item.item_subtotal)}
                                                    </p>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleRemoveItem(item.id)
                                                        }
                                                        disabled={isRemoving || isUpdating}
                                                        className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gray-400 transition-colors hover:text-red-600 disabled:opacity-40"
                                                    >
                                                        {isRemoving ? (
                                                            <LoaderCircle className="h-4 w-4 animate-spin" />
                                                        ) : (
                                                            <Trash2 className="h-4 w-4" />
                                                        )}
                                                        Remove
                                                    </button>
                                                </div>
                                            </div>

                                            {item.variant.available_stock === 0 && (
                                                <p className="text-xs font-medium text-red-600">
                                                    Currently out of stock.
                                                </p>
                                            )}

                                            {item.variant.available_stock > 0 &&
                                                item.quantity > item.variant.available_stock && (
                                                    <p className="text-xs font-medium text-red-600">
                                                        Only {item.variant.available_stock} available.
                                                    </p>
                                                )}
                                        </div>
                                    </article>
                                );
                            })}
                        </section>

                        {/* Order Summary */}
                        <aside className="border border-gray-200 bg-white p-6 lg:sticky lg:top-24">

                            <h2 className="font-heading text-lg font-bold uppercase tracking-wide text-gray-900">
                                Order Summary
                            </h2>

                            <div className="mt-6 space-y-4 border-b border-gray-200 pb-6">
                                <div className="flex justify-between text-sm">
                                    <span className="text-gray-500">
                                        Items ({items.length})
                                    </span>

                                    <span className="font-medium text-gray-900">
                                        {formatPrice(subtotal)}
                                    </span>
                                </div>

                                <div className="flex justify-between text-sm">
                                    <span className="text-gray-500">
                                        Delivery
                                    </span>

                                    <span className="font-medium text-gray-900">
                                        Calculated at checkout
                                    </span>
                                </div>
                            </div>

                            <div className="flex justify-between py-6">
                                <span className="text-sm font-bold uppercase tracking-wider text-gray-900">
                                    Subtotal
                                </span>

                                <span className="text-lg font-bold text-gray-900">
                                    {formatPrice(subtotal)}
                                </span>
                            </div>

                            <Link
                                to="/checkout"
                                className="flex w-full items-center justify-center gap-3 bg-black py-4 text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-gray-800"
                            >
                                Proceed to Checkout
                                <ArrowRight className="h-4 w-4" />
                            </Link>

                            <p className="mt-4 text-center text-[10px] leading-relaxed text-gray-400">
                                Review your items, select your delivery address
                                and apply available coupons at checkout.
                            </p>

                            <Link
                                to="/boots"
                                className="mt-6 flex items-center justify-center text-xs font-semibold uppercase tracking-widest text-gray-500 transition-colors hover:text-black"
                            >
                                Continue Shopping
                            </Link>
                        </aside>
                    </div>
                )}
            </div>

            {/* Clear Cart Confirmation */}
            <ConfirmDialog
                open={showClearDialog}
                title="Clear Cart"
                message="Are you sure you want to remove all items from your cart?"
                confirmLabel="Clear Cart"
                onConfirm={handleClearCart}
                onCancel={() => setShowClearDialog(false)}
                busy={clearingCart}
            />
        </main>
    );
};

export default CartPage;
