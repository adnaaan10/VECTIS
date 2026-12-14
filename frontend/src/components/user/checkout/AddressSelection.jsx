
import { MapPin, Home, Briefcase, MapPinned, Check } from "lucide-react";
import { Link } from "react-router-dom";

const AddressSelection = ({
    addresses,
    selectedAddressId,
    onSelect,
    onAddAddress,
}) => {
    const getAddressIcon = (type) => {
        switch (type) {
            case "HOME":
                return Home;
            case "WORK":
                return Briefcase;
            default:
                return MapPinned;
        }
    };

    if (!addresses.length) {
        return (
            <div className="border border-dashed border-gray-300 px-6 py-12 text-center">
                <MapPin className="mx-auto h-10 w-10 text-gray-400" />

                <h3 className="mt-4 font-semibold text-gray-900">
                    No saved addresses
                </h3>

                <p className="mt-2 text-sm text-gray-500">
                    Add a delivery address before continuing.
                </p>

                {onAddAddress ? (
                    <button
                        type="button"
                        onClick={onAddAddress}
                        className="mt-5 inline-flex bg-black px-6 py-3 text-xs font-bold uppercase tracking-widest text-white hover:bg-gray-800"
                    >
                        Add Address
                    </button>
                ) : (
                    <Link
                        to="/account/addresses/"
                        className="mt-5 inline-flex bg-black px-6 py-3 text-xs font-bold uppercase tracking-widest text-white hover:bg-gray-800"
                    >
                        Add Address
                    </Link>
                )}
            </div>
        );
    }

    return (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {addresses.map((address) => {
                const AddressIcon = getAddressIcon(address.address_type);
                const isSelected = selectedAddressId === address.id;

                return (
                    <button
                        key={address.id}
                        type="button"
                        onClick={() => onSelect(address.id)}
                        className={`relative w-full border p-5 text-left transition ${
                            isSelected
                                ? "border-black bg-gray-50"
                                : "border-gray-200 hover:border-gray-400"
                        }`}
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100">
                                    <AddressIcon className="h-5 w-5 text-gray-700" />
                                </div>

                                <div>
                                    <h3 className="font-semibold text-gray-900">
                                        {address.address_type}
                                    </h3>

                                    <p className="text-sm text-gray-500">
                                        {address.full_name}
                                    </p>
                                </div>
                            </div>

                            {isSelected && (
                                <Check className="h-5 w-5 text-black" />
                            )}
                        </div>

                        <div className="mt-4 space-y-1 text-sm leading-6 text-gray-600">
                            <p>{address.address_line_1}</p>

                            {address.address_line_2 && (
                                <p>{address.address_line_2}</p>
                            )}

                            {address.landmark && (
                                <p>{address.landmark}</p>
                            )}

                            <p>
                                {address.city}, {address.state} - {address.postal_code}
                            </p>

                            <p>{address.country}</p>

                            <p className="pt-2 font-medium text-gray-800">
                                Phone: {address.phone}
                            </p>
                        </div>

                        {address.is_default && (
                            <span className="mt-4 inline-block bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
                                Default Address
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
};

export default AddressSelection;
