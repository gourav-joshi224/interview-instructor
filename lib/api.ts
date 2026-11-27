import { buildBackendUrl } from "@/lib/backend";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isAuthError() {
    return this.status === 401 || this.status === 403;
  }
}

const FRIENDLY: Record<string, string> = {
  AI_UNAVAILABLE: "The AI service is busy right now. Please try again in a moment.",
  AI_NOT_CONFIGURED: "The AI service is not configured on the server yet.",
  AI_BAD_RESPONSE: "The AI service returned an unusable response. Please try again.",
  QUESTION_GENERATION_FAILED: "Could not prepare good questions right now. Please try again.",
  DAILY_LIMIT_REACHED: "You have reached today's session limit. Come back tomorrow.",
  SESSION_NOT_FOUND: "This session no longer exists.",
  RESUME_RATE_LIMIT: "You have uploaded a lot of resumes. Please try again in an hour.",
  SESSION_OUTDATED: "This session was created by an older version of the app. Please start a new one.",
};

type RequestOptions = {
  method?: "GET" | "POST";
  body?: unknown;
  /** Multipart upload. The browser sets the Content-Type with its boundary. */
  formData?: FormData;
  /** Pass the auth context's getIdToken. Omit for public endpoints. */
  getIdToken?: () => Promise<string | null>;
  signal?: AbortSignal;
};

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = options.formData ? {} : { "Content-Type": "application/json" };
  if (options.getIdToken) {
    const token = await options.getIdToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(buildBackendUrl(path), {
      method: options.method ?? (options.body || options.formData ? "POST" : "GET"),
      headers,
      body: options.formData ?? (options.body ? JSON.stringify(options.body) : undefined),
      signal: options.signal,
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0, "NETWORK");
  }

  if (response.ok) return (await response.json()) as T;

  let code = "REQUEST_FAILED";
  let message = "";
  try {
    const data = (await response.json()) as { error?: string; message?: string | string[] };
    code = data.error ?? code;
    message = Array.isArray(data.message) ? data.message.join(", ") : (data.message ?? "");
  } catch {
    // Non-JSON error body. Fall through to defaults.
  }

  if (response.status === 401 || response.status === 403) {
    throw new ApiError("Your session expired. Please sign in again.", response.status, "AUTH");
  }
  throw new ApiError(FRIENDLY[code] ?? (message || "Something went wrong. Please try again."), response.status, code);
}
