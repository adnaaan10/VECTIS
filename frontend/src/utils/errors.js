export const extractErrorMessage = (err, fallback) => {
    const data = err?.response?.data;
    if (!data) return fallback;
    if (typeof data === "string") return data.trim() || fallback;

    if (typeof data.detail === "string" && data.detail.trim()) {
        return data.detail.trim();
    }
    if (typeof data.message === "string" && data.message.trim()) {
        return data.message.trim();
    }

    if (typeof data === "object") {
        for (const value of Object.values(data).flat()) {
            if (typeof value === "string" && value.trim()) {
                return value.trim();
            }
            if (value && typeof value === "object") {
                const nested = Object.values(value).flat()[0];
                if (typeof nested === "string" && nested.trim()) {
                    return nested.trim();
                }
            }
        }
    }

    return fallback;
};
