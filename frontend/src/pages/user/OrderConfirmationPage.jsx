
import { Link, useLocation, Navigate } from "react-router-dom";
import { CheckCircle2, Package, ArrowRight } from "lucide-react";
import Breadcrumbs from "../../components/common/Breadcrumbs";

const OrderConfirmationPage = () => {
    const location = useLocation();
    const order = location.state?.order;
    const reconciliationRequired = location.state?.reconciliationRequired;

    // Prevent direct access without a successfully created order.
    if (!order?.order_id || !order?.order_number) {
        return <Navigate to="/account/orders" replace />;
    }

    const resolvedPaymentStatus =
        order.result?.payment_status || order.payment_status;
    const isPaid =
        !reconciliationRequired &&
        order.payment_method !== "COD" &&
        resolvedPaymentStatus === "PAID";

    const confirmationMessage = reconciliationRequired
        ? "Payment was captured, but the stock reservation expired and this order was cancelled. Please contact support for reconciliation."
        : order.payment_method === "COD"
          ? "Your order will be processed shortly. You can expect to pay when your order is delivered."
          : isPaid
            ? "Your payment has been received and your order will be processed shortly."
            : "Your order has been created and is awaiting payment confirmation.";

    return (
        <main className="min-h-screen bg-white px-4 py-16 sm:px-6 lg:px-10">
            <div className="mx-auto max-w-3xl">

                <Breadcrumbs
                    items={[
                        { label: "Home", to: "/" },
                        { label: "Order Confirmation" },
                    ]}
                />

                <div className="mt-10 border border-gray-200 p-8 text-center sm:p-12">

                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-50">
                        <CheckCircle2 className="h-9 w-9 text-green-600" />
                    </div>

                    <h1 className="mt-6 font-heading text-2xl font-bold uppercase tracking-tight text-gray-900 sm:text-3xl">
                        Order Placed Successfully!
                    </h1>

                    <p className="mt-3 text-sm text-gray-500">
                        Thank you for shopping with VECTIS. Your order has been placed successfully.
                    </p>

                    <div className="mt-10 border-y border-gray-200 py-6 text-left">
                        <div className="flex justify-between gap-4">
                            <span className="text-sm text-gray-500">
                                Order Number
                            </span>
                            <span className="text-sm font-bold text-gray-900">
                                {order.order_number}
                            </span>
                        </div>

                        <div className="mt-5 flex justify-between gap-4">
                            <span className="text-sm text-gray-500">
                                Total Amount
                            </span>
                            <span className="text-lg font-bold text-gray-900">
                                ₹{Number(order.total_amount).toFixed(2)}
                            </span>
                        </div>

                        <div className="mt-5 flex justify-between gap-4">
                            <span className="text-sm text-gray-500">
                                Payment Method
                            </span>
                            <span className="text-sm font-semibold text-gray-900">
                                {order.payment_method}
                            </span>
                        </div>

                        <div className="mt-5 flex justify-between gap-4">
                            <span className="text-sm text-gray-500">
                                Payment Status
                            </span>
                            <span
                                className={`text-sm font-semibold ${
                                    isPaid ? "text-green-600" : "text-yellow-600"
                                }`}
                            >
                                {isPaid ? "Paid" : "Pending"}
                            </span>
                        </div>
                    </div>

                    <div className="mt-8 flex items-center justify-center gap-3 bg-gray-50 p-4 text-left">
                        <Package className="h-5 w-5 shrink-0 text-gray-600" />
                        <p className="text-xs leading-relaxed text-gray-600">
                            {confirmationMessage}
                        </p>
                    </div>

                    <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                        <Link
                            to="/boots"
                            className="inline-flex items-center justify-center gap-2 bg-black px-6 py-4 text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-gray-800"
                        >
                            Continue Shopping
                            <ArrowRight className="h-4 w-4" />
                        </Link>

                        <Link
                            to="/"
                            className="inline-flex items-center justify-center border border-gray-300 px-6 py-4 text-xs font-bold uppercase tracking-widest text-gray-700 transition-colors hover:border-black hover:text-black"
                        >
                            Back to Home
                        </Link>
                    </div>

                </div>
            </div>
        </main>
    );
};

export default OrderConfirmationPage;
