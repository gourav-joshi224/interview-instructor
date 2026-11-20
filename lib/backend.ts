const DEFAULT_BACKEND_URL = "http://127.0.0.1:3001";

/** The app is a static export, so only NEXT_PUBLIC_* values exist at runtime. */
export function getBackendApiUrl(): string {
  return (process.env.NEXT_PUBLIC_BACKEND_API_URL ?? DEFAULT_BACKEND_URL).replace(/\/+$/, "");
}

export function buildBackendUrl(path: string): string {
  return `${getBackendApiUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}
