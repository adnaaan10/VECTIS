
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    Heart,
    Trash2,
    ArrowRight,
    LoaderCircle,
    AlertCircle,
    ShoppingBag,
} from "lucide-react";

import wishlistService from "../../services/WishlistService/wishlistService";
import SmartImage from "../../components/common/SmartImage";
import { useWishlist } from "../../context/WishlistContext";
import { extractErrorMessage } from "../../utils/errors";

const WishlistPage = () => {
    const { wishlist, fetchWishlist } = useWishlist();

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [isUnauthenticated, setIsUnauthenticated] = useState(false);
    const [removingItem, setRemovingItem] = useState(null);

    const loadWishlist = async () => {
        try {
            setLoading(true);
            setError("");
            setIsUnauthenticated(false);

            await fetchWishlist();
        } catch (err) {
            if (err.response?.status === 401) {
                setIsUnauthenticated(true);
            } else {
                setError(
                    extractErrorMessage(
                        err,
                        "Unable to load your wishlist. Please try again."
                    )
                );
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadWishlist();
    }, []);

    const handleRemoveItem = async (itemId) => {
        try {
            setRemovingItem(itemId);
            setError("");

            await wishlistService.removeWishlistItem(itemId);
            await fetchWishlist();

        } catch (err) {
            setError(
                extractErrorMessage(
                    err,
                    "Unable to remove this product from your wishlist."
                )
            );
        } finally {
            setRemovingItem(null);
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
                <Heart className="mb-5 h-16 w-16 text-gray-300" />

                <h2 className="font-heading text-xl font-bold uppercase tracking-wide text-gray-900">
                    Login Required
                </h2>

                <p className="mt-2 max-w-sm text-sm text-gray-500">
                    Please log in to view and manage your wishlist.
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

    if (error && !wishlist) {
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
                    onClick={loadWishlist}
                    className="mt-6 bg-black px-6 py-3 text-xs font-bold uppercase tracking-widest text-white"
                >
                    Try Again
                </button>
            </div>
        );
    }

    const items = wishlist?.items || [];

    const formatPrice = (price) =>
        `₹${Number(price || 0).toLocaleString("en-IN")}`;

    return (
        <main className="min-h-screen bg-white px-4 py-12 sm:px-6 lg:px-10">
            <div className="mx-auto max-w-7xl">

                {/* Page Header */}
                <div className="mb-10 border-b border-gray-200 pb-6">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.25em] text-gray-500">
                        VECTIS / SHOPPING
                    </p>

                    <h1 className="font-heading text-3xl font-bold uppercase tracking-tight text-gray-900 sm:text-4xl">
                        Your Wishlist
                    </h1>

                    <p className="mt-2 text-sm text-gray-500">
                        {items.length} {items.length === 1 ? "product" : "products"} saved
                    </p>
                </div>

                {/* Error Message */}
                {error && (
                    <div className="mb-6 flex items-center gap-3 border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                        <AlertCircle className="h-5 w-5 shrink-0" />
                        {error}
                    </div>
                )}

                {/* Empty Wishlist */}
                {items.length === 0 ? (
                    <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
                        <Heart className="h-16 w-16 text-gray-300" />

                        <h2 className="mt-6 font-heading text-xl font-bold uppercase tracking-wide text-gray-900">
                            Your Wishlist is Empty
                        </h2>

                        <p className="mt-2 max-w-sm text-sm text-gray-500">
                            Save your favourite football boots here and come
                            back whenever you're ready.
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

                    /* Wishlist Products */
                    <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {items.map((item) => {
                            const product = item.product;
                            const isRemoving = removingItem === item.id;

                            return (
                                <article
                                    key={item.id}
                                    className="group border border-gray-200 bg-white"
                                >
                                    {/* Product Image */}
                                    <Link
                                        to={`/product/${product.id}`}
                                        className="relative block aspect-square overflow-hidden bg-neutral-100"
                                    >
                                        <SmartImage
                                            src={product.primary_image}
                                            alt={product.name}
                                            label={product.name}
                                            className="h-full w-full object-contain p-5 transition-transform duration-500 group-hover:scale-105"
                                        />
                                    </Link>

                                    {/* Product Details */}
                                    <div className="p-4">
                                        <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                                            {product.brand_name}
                                        </p>

                                        <Link
                                            to={`/product/${product.id}`}
                                            className="mt-2 block font-heading text-base font-bold text-gray-900 hover:text-gray-600"
                                        >
                                            {product.name}
                                        </Link>

                                        <p className="mt-3 text-sm font-bold text-gray-900">
                                            {formatPrice(product.selling_price)}
                                        </p>

                                        <div className="mt-5 flex items-center gap-3">
                                            <Link
                                                to={`/product/${product.id}`}
                                                className="flex flex-1 items-center justify-center gap-2 bg-black px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-white transition-colors hover:bg-gray-800"
                                            >
                                                <ShoppingBag className="h-4 w-4" />
                                                View Product
                                            </Link>

                                            <button
                                                type="button"
                                                onClick={() => handleRemoveItem(item.id)}
                                                disabled={isRemoving}
                                                aria-label="Remove from wishlist"
                                                className="flex h-11 w-11 shrink-0 items-center justify-center border border-gray-200 text-gray-500 transition-colors hover:border-red-200 hover:text-red-600 disabled:opacity-50"
                                            >
                                                {isRemoving ? (
                                                    <LoaderCircle className="h-4 w-4 animate-spin" />
                                                ) : (
                                                    <Trash2 className="h-4 w-4" />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </section>
                )}
            </div>
        </main>
    );
};

export default WishlistPage;
