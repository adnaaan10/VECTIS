import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const SortableImageItem = ({ id, children }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            className="relative"
        >
            <button
                type="button"
                {...attributes}
                {...listeners}
                aria-label="Drag to reorder image"
                className="absolute right-2 top-2 z-10 cursor-grab rounded-sm bg-white/90 px-3 py-2 text-sm font-semibold text-gray-700 shadow active:cursor-grabbing"
            >
                Drag
            </button>

            {children}
        </div>
    );
};

export default SortableImageItem;