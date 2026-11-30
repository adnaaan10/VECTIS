
import { ArrowUpDown } from "lucide-react";
import CustomDropdown from "./CustomDropdown";

const SORT_OPTIONS = [
    { value: "-created_at", label: "Newest First" },
    { value: "selling_price", label: "Price: Low to High" },
    { value: "-selling_price", label: "Price: High to Low" },
    { value: "name", label: "Name: A to Z" },
    { value: "-name", label: "Name: Z to A" },
];

const SortDropdown = ({ value, onChange }) => {
    return (
        <div className="flex items-center gap-3">
            <ArrowUpDown className="h-4 w-4 shrink-0 text-gray-500" />

            <span className="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-gray-500">
                Sort By
            </span>

            <CustomDropdown
                value={value}
                onChange={onChange}
                options={SORT_OPTIONS}
            />
        </div>
    );
};

export default SortDropdown;
