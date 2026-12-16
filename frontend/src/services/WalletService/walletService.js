import api from "../api";

const BASE_URL = "/wallet/";

const getWallet = async () => {
    const response = await api.get(BASE_URL);
    return response.data;
};

const getWalletTransactions = async (page = 1, pageSize = 10) => {
    const response = await api.get(`${BASE_URL}transactions/`, {
        params: {
            page,
            page_size: pageSize,
        },
    });
    return response.data;
};

const walletService = {
    getWallet,
    getWalletTransactions,
};

export default walletService;
