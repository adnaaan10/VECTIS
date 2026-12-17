import api from "../api";

const DASHBOARD_ADMIN_BASE = "/admin/dashboard/";

export const getAdminDashboardSummary = ({ signal } = {}) => {
    return api.get(DASHBOARD_ADMIN_BASE, { signal });
};
