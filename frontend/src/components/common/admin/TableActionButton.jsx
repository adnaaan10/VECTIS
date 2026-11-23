const TableActionButton = ({
    children,
    icon: Icon,
    variant = "default",
    disabled = false,
    loading = false,
    onClick,
}) => {
    const variants = {
        default: "border border-gray-300 text-gray-700 hover:bg-gray-100",
        danger: "bg-red-600 text-white hover:bg-red-700",
        primary: "bg-black text-white hover:bg-gray-800",
    };

    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled || loading}
            className={`flex items-center gap-1 rounded-sm px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]}`}
        >
            {Icon && <Icon className="h-3.5 w-3.5" />}

            {loading ? "Processing..." : children}
        </button>
    );
};

export default TableActionButton;