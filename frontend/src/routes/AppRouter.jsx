
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import AdminLayout from "../layouts/AdminLayout";
import UserLayout from "../layouts/UserLayout";

import LoginPage from "../pages/auth/LoginPage";
import HomePage from "../pages/user/HomePage";
import RegisterPage from "../pages/auth/RegisterPage";
import VerifyEmail from "../pages/auth/VerifyEmail";
import ForgotPassword from "../pages/auth/ForgotPassword";
import ResetPassword from "../pages/auth/ResetPassword";
import ProfilePage from "../pages/user/ProfilePage";
import AddressPage from "../pages/user/AddressPage";
import ChangePasswordPage from "../pages/user/ChangePasswordPage";
import ChangeEmailPage from "../pages/user/ChangeEmailPage";

import ProtectedAdminRoute from "../components/common/ProtectedAdminRoute";
import AdminDashboardPage from "../pages/admin/AdminDashboardPage";
import Customers from "../pages/admin/Customers";
import BrandsPage from "../pages/admin/catalog/BrandsPage";
import CategoriesPage from "../pages/admin/catalog/CategoriesPage";
import SizesPage from "../pages/admin/catalog/SizesPage";
import ProductsPage from "../pages/admin/products/ProductsPage";
import ProductManagementPage from "../pages/admin/products/ProductManagementPage";
import CustomerBrandsPage from "../pages/user/BrandsPage";
import NewArrivalsPage from "../pages/user/NewArrivalsPage";
import CustomerProductsPage from "../pages/user/ProductsPage";
import ProductDetailPage from "../pages/user/ProductDetailPage";
import CustomerCategoriesPage from "../pages/user/CategoriesPage";
import CartPage from "../pages/user/CartPage";
import WishlistPage from "../pages/user/WishlistPage";
import CouponPage from "../pages/admin/coupons/CouponsPage";
import OrdersPage from "../pages/admin/orders/OrdersPage";
import AdminOrderDetailsPage from "../pages/admin/orders/OrderDetailsPage";
import ReturnsPage from "../pages/admin/returns/ReturnsPage";
import ReturnDetailsPage from "../pages/admin/returns/ReturnDetailsPage";
import CheckoutPage from "../pages/user/CheckoutPage";
import OrderConfirmationPage from "../pages/user/OrderConfirmationPage";
import MyOrdersPage from "../pages/user/MyOrdersPage";
import OrderDetailsPage from "../pages/user/OrderDetailsPage";
import MyReturnsPage from "../pages/user/MyReturnsPage";
import MyWalletPage from "../pages/user/MyWalletPage";
import ScrollToTop from "../components/common/ScrollToTop";

function AppRouter() {
    return (
        <BrowserRouter>
            <ScrollToTop/>
            <Routes>
                {/* Authentication routes */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/forgot-password" element={<ForgotPassword/>}/>
                <Route path="/reset-password" element={<ResetPassword/>}/>

                {/* Customer routes */}
                <Route element={<UserLayout />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/brands" element={<CustomerBrandsPage />} />
                    <Route path="/boots" element={<CustomerProductsPage/>} />
                    <Route path="/categories" element={<CustomerCategoriesPage />} />
                    <Route path="/new-arrivals" element={<NewArrivalsPage />} />
                    <Route path="/product/:productId" element={<ProductDetailPage />} />
                    <Route path="/cart" element={<CartPage />} />
                    <Route path="/wishlist" element={<WishlistPage />} />
                    <Route path="/checkout" element={<CheckoutPage />} />
                    <Route path="/order-confirmation" element={<OrderConfirmationPage />} />
                    <Route path="/account/profile" element={<ProfilePage/>}/>
                    <Route path="/account/orders" element={<MyOrdersPage />} />
                    <Route path="/account/orders/:orderId" element={<OrderDetailsPage />} />
                    <Route path="/account/returns" element={<MyReturnsPage />} />
                    <Route path="/account/wallet" element={<MyWalletPage />} />
                    <Route path="/account/addresses/" element={<AddressPage/>}/>
                    <Route path="/account/change-password/" element={<ChangePasswordPage/>}/>
                    <Route path="/account/change-email/" element={<ChangeEmailPage/>}/>
                </Route>

                {/* Admin routes */}
                <Route path="/admin" element={<ProtectedAdminRoute />}>
                    <Route element={<AdminLayout />}>
                        <Route
                            index
                            element={<Navigate to="dashboard" replace />}
                        />
                        <Route path="dashboard" element={<AdminDashboardPage />} />
                        <Route path="customers" element={<Customers />} />
                        <Route path="brands" element={<BrandsPage />} />
                        <Route path="categories" element={<CategoriesPage />} />
                        <Route path="sizes" element={<SizesPage />} />
                        <Route path="products" element={<ProductsPage/>} />
                        <Route path="products/:productId/manage" element={<ProductManagementPage/>} />
                        <Route path="orders" element={<OrdersPage />} />
                        <Route path="orders/:orderId" element={<AdminOrderDetailsPage />} />
                        <Route path="returns" element={<ReturnsPage />} />
                        <Route path="returns/:returnId" element={<ReturnDetailsPage />} />
                        <Route path="coupons" element={<CouponPage/>} />
                    </Route>
                </Route>
            </Routes>
        </BrowserRouter>
    );
}

export default AppRouter;
