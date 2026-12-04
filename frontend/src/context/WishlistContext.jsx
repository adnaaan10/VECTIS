import {
    createContext,
    useContext,
    useEffect,
    useState,
} from "react";

import { useAuth } from "./AuthContext";
import wishlistService from "../services/WishlistService/wishlistService";

const WishlistContext = createContext(null);

export const WishlistProvider = ({ children }) => {
    const { user } = useAuth();

    const [wishlist, setWishlist] = useState(null);
    const [wishlistLoading, setWishlistLoading] = useState(false);

    const wishlistCount = wishlist?.items?.length || 0;

    const fetchWishlist = async () => {
        if (!user) {
            setWishlist(null);
            return;
        }

        try {
            setWishlistLoading(true);

            const data = await wishlistService.getWishlist();
            setWishlist(data);
        } catch (error) {
            setWishlist(null);
            throw error;
        } finally {
            setWishlistLoading(false);
        }
    };

    useEffect(() => {
        if (user?.role === "USER") {
            fetchWishlist().catch(() => {});
        } else {
            setWishlist(null);
        }
    }, [user]);

    return (
        <WishlistContext.Provider
            value={{
                wishlist,
                setWishlist,
                wishlistCount,
                wishlistLoading,
                fetchWishlist,
            }}
        >
            {children}
        </WishlistContext.Provider>
    );
};

export const useWishlist = () => {
    const context = useContext(WishlistContext);

    if (!context) {
        throw new Error(
            "useWishlist must be used inside WishlistProvider"
        );
    }

    return context;
};