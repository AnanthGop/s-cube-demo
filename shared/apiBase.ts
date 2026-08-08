const DEFAULT_BACKEND_PORT = "3002";

type ResolveApiBaseOptions = {
  hostname?: string;
  envApiBaseUrl?: string;
};

const trimTrailingSlashes = (value: string) => value.replace(/\/+$/, "");
const trimLeadingSlashes = (value: string) => value.replace(/^\/+/, "");

const getViteApiBaseUrl = () => {
  const meta = import.meta as ImportMeta & {
    env?: { VITE_API_BASE_URL?: string };
  };
  return meta.env?.VITE_API_BASE_URL;
};

const getBrowserHostname = () => {
  if (typeof window !== "undefined" && window.location.hostname) {
    return window.location.hostname;
  }
  return "localhost";
};

export const resolveApiBaseUrl = ({
  hostname = getBrowserHostname(),
  envApiBaseUrl = getViteApiBaseUrl(),
}: ResolveApiBaseOptions = {}) => {
  const explicitBaseUrl = envApiBaseUrl?.trim();
  if (explicitBaseUrl) return trimTrailingSlashes(explicitBaseUrl);
  return `http://${hostname}:${DEFAULT_BACKEND_PORT}/api`;
};

export const API_BASE_URL = resolveApiBaseUrl();

export const apiUrl = (path: string, baseUrl = API_BASE_URL) => {
  const normalizedPath = trimLeadingSlashes(path);
  return `${trimTrailingSlashes(baseUrl)}/${normalizedPath}`;
};

export const absoluteApiUrl = (pathOrUrl: string, baseUrl = API_BASE_URL) => {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  if (pathOrUrl.startsWith("/api/")) {
    return apiUrl(pathOrUrl.replace(/^\/api\/?/, ""), baseUrl);
  }
  return apiUrl(pathOrUrl, baseUrl);
};
