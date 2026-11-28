import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const client = axios.create({
  baseURL: API_BASE_URL,
});

let refreshPromise = null;

function clearSessionAndRedirect() {
  localStorage.removeItem("token");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("user");

  if (window.location.pathname !== "/login") {
    window.location.assign("/login");
  }
}

client.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error),
);

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const originalRequest = error.config;
    const requestUrl = originalRequest?.url || "";

    const isAuthRequest =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/refresh");

    if (status !== 401 || isAuthRequest || !originalRequest) {
      return Promise.reject(error);
    }

    const storedRefreshToken =
      localStorage.getItem("refreshToken");

    if (originalRequest._retry || !storedRefreshToken) {
      clearSessionAndRedirect();
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      // Concurrent 401 responses share one refresh request.
      if (!refreshPromise) {
        refreshPromise = axios
          .post(
            `${API_BASE_URL.replace(/\/$/, "")}/auth/refresh`,
            { refreshToken: storedRefreshToken },
            { headers: { "Content-Type": "application/json" } },
          )
          .then((response) => {
            const authData = response.data?.data;

            if (!authData?.token || !authData?.refreshToken) {
              throw new Error(
                "The refresh endpoint returned incomplete authentication data.",
              );
            }

            localStorage.setItem("token", authData.token);
            localStorage.setItem(
              "refreshToken",
              authData.refreshToken,
            );

            if (authData.user) {
              localStorage.setItem(
                "user",
                JSON.stringify(authData.user),
              );
            }

            return authData.token;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const newAccessToken = await refreshPromise;

      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization =
        `Bearer ${newAccessToken}`;

      return client(originalRequest);
    } catch (refreshError) {
      clearSessionAndRedirect();
      return Promise.reject(refreshError);
    }
  },
);

export default client;
