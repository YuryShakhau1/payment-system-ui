import axios from 'axios';

export const apiClient = axios.create({
    baseURL: 'http://localhost:8100',
    // baseURL: 'https://payment-system.local',
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json',
    },
    timeout: 10000
});

// apiClient.interceptors.request.use(
//     (config) => {
//         if (config.url) {
//             const pathname = config.url.split('?')[0];
//             if (pathname.endsWith('/auth/keycloak/callback')) {
//                 config.baseURL = 'http://localhost:8081';
//             }
//         }
//         return config;
//     },
//     (error) => {
//         return Promise.reject(error);
//     }
// );

type FailedRequestPromise = {
    resolve: () => void;
    reject: (error: unknown) => void;
};

let isRefreshing = false;
let failedQueue: FailedRequestPromise[] = [];

const processQueue = (error: unknown = null) => {
    failedQueue.forEach(prom => {
        if (error) {
            prom.reject(error);
        } else {
            prom.resolve();
        }
    });

    failedQueue = [];
};

apiClient.interceptors.response.use(
    (response) => {
        return response;
    },
    async (error) => {
        const originalRequest = error.config;

        if (!originalRequest) {
            return Promise.reject(error);
        }

        const ignoredUrls = ['/auth/login', '/auth/users/change-password', '/auth/token/refresh'];
        if (ignoredUrls.includes(originalRequest.url)) {
            return Promise.reject(error);
        }

        if (error.response?.status === 401 && !originalRequest._retry) {
            originalRequest._retry = true;

            if (isRefreshing) {
                return new Promise<void>((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                })
                    .then(() => apiClient(originalRequest))
                    .catch((err) => Promise.reject(err));
            }

            isRefreshing = true;

            try {
                await apiClient.post('/auth/token/refresh');

                processQueue(null);
                return apiClient(originalRequest);
            } catch (refreshError) {
                processQueue(refreshError);

                if (window.location.pathname !== '/login') {
                    window.location.href = '/login';
                }

                return Promise.reject(refreshError);
            } finally {
                isRefreshing = false;
            }
        }

        return Promise.reject(error);
    }
);
