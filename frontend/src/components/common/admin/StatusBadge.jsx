const StatusBadge = ({ active }) => {
    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest ${
                active
                    ? "bg-gray-100 text-gray-700"
                    : "bg-red-50 text-red-700"
            }`}
        >
            <span
                className={`h-1.5 w-1.5 rounded-full ${
                    active ? "bg-gray-700" : "bg-red-600"
                }`}
            />

            {active ? "Active" : "Inactive"}
        </span>
    );
};

export default StatusBadge;