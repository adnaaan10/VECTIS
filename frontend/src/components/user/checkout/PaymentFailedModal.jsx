
import { AlertCircle } from "lucide-react";

const PaymentFailedModal = ({
    isOpen,
    onViewOrder,
    onClose,
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
            <div className="w-full max-w-md bg-white p-8 shadow-xl">

                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
                    <AlertCircle className="h-7 w-7 text-red-600" />
                </div>

                <h2 className="mt-5 text-center font-heading text-xl font-bold uppercase tracking-wide text-gray-900">
                    Payment Not Completed
                </h2>

                <p className="mt-3 text-center text-sm leading-6 text-gray-600">
                    We couldn't complete your payment. Your order has been
                    created, but the payment is still pending or failed.
                </p>

                <div className="mt-6 bg-gray-50 p-4">
                    <p className="text-sm font-semibold text-gray-900">
                        What happens next?
                    </p>

                    <p className="mt-2 text-sm leading-6 text-gray-600">
                        You can retry your payment from your order details
                        page while your stock reservation is active.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onViewOrder}
                    className="mt-6 w-full bg-black px-6 py-3 text-xs font-bold uppercase tracking-widest text-white transition hover:bg-gray-800"
                >
                    View Order Details
                </button>

                <button
                    type="button"
                    onClick={onClose}
                    className="mt-3 w-full border border-gray-300 px-6 py-3 text-xs font-bold uppercase tracking-widest text-gray-700 transition hover:bg-gray-50"
                >
                    Close
                </button>
            </div>
        </div>
    );
};

export default PaymentFailedModal;
