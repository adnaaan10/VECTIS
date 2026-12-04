import {
    createContext,
    useContext,
    useEffect,
    useState,
} from "react";

import { useAuth } from "./AuthContext";
import cartService from "../services/CartService/cartService";

const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
    const { user } = useAuth();

    const [cart, setCart] = useState(null);
    const [cartLoading, setCartLoading] = useState(false);

    const cartCount = cart?.items?.length || 0;

    const fetchCart = async () => {
        if (!user) {
            setCart(null);
            return;
        }

        try {
            setCartLoading(true);

            const data = await cartService.getCart();
            setCart(data);
        } catch (error) {
            setCart(null);
            throw error;
        } finally {
            setCartLoading(false);
        }
    };

    useEffect(() => {
        if (user?.role === "USER") {
            fetchCart().catch(() => {});
        } else {
            setCart(null);
        }
    }, [user]);

    return (
        <CartContext.Provider
            value={{
                cart,
                setCart,
                cartCount,
                cartLoading,
                fetchCart,
            }}
        >
            {children}
        </CartContext.Provider>
    );
};

export const useCart = () => {
    const context = useContext(CartContext);

    if (!context) {
        throw new Error("useCart must be used inside CartProvider");
    }

    return context;
};
