
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

const CustomDropdown = ({
    options = [],
    value = "",
    onChange,
    placeholder = "Select an option",
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    const selectedOption = options.find(
        (option) => option.value === value
    );

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target)
            ) {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    // Close dropdown with Escape key
    useEffect(() => {
        const handleEscape = (event) => {
            if (event.key === "Escape") {
                setIsOpen(false);
            }
        };

        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("keydown", handleEscape);
        };
    }, []);

    const handleSelect = (optionValue) => {
        onChange(optionValue);
        setIsOpen(false);
    };

    return (
        <div ref={dropdownRef} className="relative w-full md:w-52">

            {/* Dropdown trigger */}
            <button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                className={`flex w-full items-center justify-between rounded-sm border bg-white px-4 py-3 text-left text-sm transition-colors ${
                    isOpen
                        ? "border-black"
                        : "border-gray-300 hover:border-black"
                }`}
            >
                <span
                    className={
                        selectedOption
                            ? "font-medium text-gray-800"
                            : "text-gray-500"
                    }
                >
                    {selectedOption?.label || placeholder}
                </span>

                <ChevronDown
                    className={`h-4 w-4 text-gray-500 transition-transform ${
                        isOpen ? "rotate-180" : ""
                    }`}
                />
            </button>

            {/* Dropdown options */}
            {isOpen && (
                <div
                    role="listbox"
                    className="absolute left-0 top-full z-50 mt-2 max-h-60 w-full overflow-y-auto rounded-sm border border-gray-200 bg-white py-1 shadow-lg"
                >
                    {options.map((option) => {
                        const isSelected = option.value === value;

                        return (
                            <button
                                key={option.value}
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => handleSelect(option.value)}
                                className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm transition-colors ${
                                    isSelected
                                        ? "bg-gray-100 font-semibold text-black"
                                        : "text-gray-600 hover:bg-gray-100 hover:text-black"
                                }`}
                            >
                                {option.label}

                                {isSelected && (
                                    <Check className="h-4 w-4 text-black" />
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default CustomDropdown;
