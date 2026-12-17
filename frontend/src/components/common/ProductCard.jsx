
import { useState,useEffect  } from "react";
import { Link } from "react-router-dom";
import { Heart, ArrowRight } from "lucide-react";
import SmartImage from "./SmartImage";

import { useWishlist } from "../../context/WishlistContext";
import { useAuth } from "../../context/AuthContext";
import wishlistService from "../../services/WishlistService/wishlistService";
import { toast } from "react-toastify";
import { extractErrorMessage } from "../../utils/errors";

const ProductCard = ({ product }) => {

  const brand = product.brand_name || product.brand;
  const name = product.name;
  const image = product.primary_image || product.image;
  const price = product.selling_price ?? product.price;
  const oldPrice = product.regular_price ?? product.oldPrice;
  const discount = product.discount_percentage ?? product.discount;
  const variant = product.model || product.variant;
  const id = product.id;

  const badge =
    product.badge || (product.is_featured ? "Featured" : null);


  const { user } = useAuth();
  const { wishlist, setWishlist, wishlistLoading, fetchWishlist } = useWishlist();

  const [actionLoading, setActionLoading] = useState(false);
  const [wishlistError, setWishlistError] = useState("");

  const wishlistItem = wishlist?.items?.find(
    (item) => item.product.id === product.id
  );

  const liked = Boolean(wishlistItem);

  useEffect(() => {
    if (!wishlistError) return;

    const timer = setTimeout(() => {
      setWishlistError("");
    }, 3000);

    return () => clearTimeout(timer);
  }, [wishlistError]);


  const handleWishlistToggle = async (event) => {
    event.preventDefault();
    event.stopPropagation();

    if (!user) {
        setWishlistError("Please log in to save products.");
        return;
    }

    if (actionLoading || wishlistLoading) return;

    try {
        setActionLoading(true);
        setWishlistError("");

        if (liked) {
            await wishlistService.removeWishlistItem(wishlistItem.id);
            toast.error("Product removed from the wishlist");
        } else {
            await wishlistService.addWishlistItem(product.id);
            toast.success("Product added to the wishlist successfully");
        }

        await fetchWishlist();

    } catch (err) {
        setWishlistError(
            extractErrorMessage(err, "Unable to update your wishlist.")
        );
    } finally {
        setActionLoading(false);
    }
  };

  return (
    <Link
      to={`/product/${id}`}
      className="group flex h-full flex-col overflow-hidden rounded-sm border border-gray-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-neutral-100">
        {badge && (
          <span className="absolute left-3 top-3 z-10 rounded-sm bg-black px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-white">
            {badge}
          </span>
        )}

        <button
          type="button"
          onClick={handleWishlistToggle}
          disabled={actionLoading || wishlistLoading}
          aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 transition-colors hover:text-black disabled:opacity-50"
        >
          <Heart
            className={`h-4 w-4 ${
              liked ? "fill-black text-black" : ""
            }`}
          />
        </button>

        {wishlistError && (
          <p className="absolute right-3 top-12 z-10 max-w-48 bg-white px-3 py-2 text-xs text-red-600 shadow">
            {wishlistError}
          </p>
        )}

        <SmartImage
          src={image}
          alt={name}
          label={name}
          className="h-full w-full object-contain p-5 transition-transform duration-500 group-hover:scale-105"
        />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
            {brand}
          </span>

          {discount ? (
            <span className="text-[10px] font-bold text-red-600">
              -{discount}%
            </span>
          ) : (
            <span className="text-[10px] uppercase tracking-widest text-gray-400">
              {variant}
            </span>
          )}
        </div>

        <h3 className="mt-2 min-h-10 font-heading text-base font-bold leading-snug text-gray-900">
          {name}
        </h3>

        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-sm font-bold text-gray-900">
            ₹{price}
          </span>

          {oldPrice && (
            <span className="text-xs text-gray-400 line-through">
              ₹{oldPrice}
            </span>
          )}
        </div>

        <div className="mt-auto flex w-full items-center justify-center gap-2 rounded-sm bg-black py-3 text-[11px] font-bold uppercase tracking-widest text-white transition-colors group-hover:bg-gray-800">
          View Product
          <ArrowRight className="h-3.5 w-3.5" />
        </div>
      </div>
    </Link>
  );
};

export default ProductCard;
