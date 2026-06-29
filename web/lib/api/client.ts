import axios, {
  AxiosError,
  type InternalAxiosRequestConfig,
} from "axios";

import { env } from "@/lib/env";

const API_PREFIX = "/api/v1";

export const apiClient = axios.create({
  baseURL: env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
  },
});

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let refreshing = false;
let queue: Array<() => void> = [];

const processQueue = () => {
  queue.forEach((callback) => callback());
  queue = [];
};

apiClient.interceptors.response.use(
  (response) => response,

  async (error: AxiosError) => {
    const originalRequest = error.config as RetryConfig;

    if (!originalRequest) {
      return Promise.reject(error);
    }

    if (
      error.response?.status !== 401 ||
      originalRequest._retry ||
      originalRequest.url?.includes("/auth/refresh")
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    if (refreshing) {
      return new Promise((resolve) => {
        queue.push(() => resolve(apiClient(originalRequest)));
      });
    }

    refreshing = true;

    try {
      await apiClient.post(`${API_PREFIX}/auth/refresh`);

      processQueue();

      refreshing = false;

      return apiClient(originalRequest);
    } catch (refreshError) {
      refreshing = false;
      queue = [];

      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }

      return Promise.reject(refreshError);
    }
  }
);