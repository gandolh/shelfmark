import {
  bookBulkResultSchema,
  bookListSchema,
  bookSchema,
  type Book,
  type BookBulk,
  type BookBulkResult,
  type BookPatch,
  type BookSave,
  type ImportJob,
  type Recommendation,
  type RecommendationImport,
  type RefreshJob,
  importJobSchema,
  recommendationListSchema,
  refreshJobSchema,
} from "@shelfmark/shared";
import { API_BASE } from "./base";

export { API_BASE } from "./base";

export type ApiErrorCode =
  "validation" | "not_found" | "conflict" | "internal" | "signed_out" | "network" | "bad_response" | (string & {});

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, code: ApiErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function isApiError(error: unknown, code?: ApiErrorCode): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code);
}

/** A refusal about now and not about what was asked: the same request can work later. */
export function isTryLater(error: unknown): boolean {
  if (!isApiError(error)) return false;
  return error.code === "network" || error.status === 401 || error.status === 429 || error.status >= 500;
}

const signedOutListeners = new Set<() => void>();

export function onSignedOut(listener: () => void): () => void {
  signedOutListeners.add(listener);
  return () => {
    signedOutListeners.delete(listener);
  };
}

function signedOut(): void {
  for (const listener of signedOutListeners) listener();
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface ResponseSchema<T> {
  safeParse(data: unknown): { success: true; data: T } | { success: false };
}

export interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
  noSignOut?: boolean;
}

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export function apiRequest<T>(path: string, options: RequestOptions & { schema: ResponseSchema<T> }): Promise<T>;
export function apiRequest(path: string, options?: RequestOptions): Promise<void>;
export async function apiRequest<T>(
  path: string,
  options: RequestOptions & { schema?: ResponseSchema<T> } = {},
): Promise<T | void> {
  const { method = "GET", body, signal, schema, noSignOut = false } = options;
  const headers: Record<string, string> = { accept: "application/json" };
  const init: RequestInit = { method, headers, credentials: "same-origin", signal };
  if (body instanceof Blob) {
    if (body.type) headers["content-type"] = body.type;
    init.body = body;
  } else if (body !== undefined) {
    headers["content-type"] = "application/json";
    init.body = JSON.stringify(body);
  }

  const response = await send(apiUrl(path), init, signal);

  if (response.status === 401 && !noSignOut) throw sessionEnded();
  if (!response.ok) throw await failure(response);
  if (!schema) return;

  const data: unknown = await response.json().catch(() => undefined);
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new ApiError(
      response.status,
      "bad_response",
      "Shelfmark sent an answer this app doesn't understand. Reload the page.",
    );
  }
  return parsed.data;
}

export async function apiBlob(path: string, options: Pick<RequestOptions, "signal"> = {}): Promise<Blob> {
  const { signal } = options;
  const response = await send(apiUrl(path), { credentials: "same-origin", signal }, signal);
  if (response.status === 401) throw sessionEnded();
  if (!response.ok) throw await failure(response);
  return response.blob();
}

function sessionEnded(): ApiError {
  signedOut();
  return new ApiError(401, "signed_out", "You're signed out. Sign in to carry on.");
}

let held = false;

/** For a page that is open before the session has answered: a held call fails at once, as it does without a network. */
export function holdCalls(hold: boolean): void {
  held = hold;
}

async function send(url: string, init: RequestInit, signal: AbortSignal | undefined): Promise<Response> {
  if (held) throw unreachable();
  try {
    return await fetch(url, init);
  } catch (error) {
    if (signal?.aborted) throw signal.reason ?? error;
    throw unreachable(error);
  }
}

function unreachable(cause?: unknown): ApiError {
  return new ApiError(0, "network", "Shelfmark can't be reached. Check your connection.", { cause });
}

async function failure(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => undefined);
  if (isErrorBody(body)) return new ApiError(response.status, body.error.code, body.error.message);
  return new ApiError(response.status, "bad_response", "Shelfmark isn't answering right now. Try again in a moment.");
}

function isErrorBody(body: unknown): body is { error: { code: string; message: string } } {
  if (typeof body !== "object" || body === null || !("error" in body)) return false;
  const error = body.error;
  return (
    typeof error === "object" &&
    error !== null &&
    typeof (error as { code?: unknown }).code === "string" &&
    typeof (error as { message?: unknown }).message === "string"
  );
}

type CallOptions = Pick<RequestOptions, "signal">;

export const booksApi = {
  list: async (options?: CallOptions): Promise<Book[]> =>
    (await apiRequest("/api/books", { ...options, schema: bookListSchema })).books,

  get: (id: number, options?: CallOptions): Promise<Book> =>
    apiRequest(`/api/books/${id}`, { ...options, schema: bookSchema }),

  create: (body: BookSave, options?: CallOptions): Promise<Book> =>
    apiRequest("/api/books", { ...options, method: "POST", body, schema: bookSchema }),

  patch: (id: number, patch: BookPatch, options?: CallOptions): Promise<Book> =>
    apiRequest(`/api/books/${id}`, { ...options, method: "PATCH", body: patch, schema: bookSchema }),

  remove: (id: number, options?: CallOptions): Promise<void> =>
    apiRequest(`/api/books/${id}`, { ...options, method: "DELETE" }),

  bulk: (body: BookBulk, options?: CallOptions): Promise<BookBulkResult> =>
    apiRequest("/api/books/bulk", { ...options, method: "POST", body, schema: bookBulkResultSchema }),
};

export const recommendationsApi = {
  list: async (options?: CallOptions): Promise<Recommendation[]> =>
    (await apiRequest("/api/recommendations", { ...options, schema: recommendationListSchema })).recommendations,

  startImport: (picks: RecommendationImport, options?: CallOptions): Promise<ImportJob> =>
    apiRequest("/api/recommendations/import", { ...options, method: "POST", body: picks, schema: importJobSchema }),

  importProgress: (options?: CallOptions): Promise<ImportJob> =>
    apiRequest("/api/recommendations/import", { ...options, schema: importJobSchema }),

  dismiss: (key: string, options?: CallOptions): Promise<void> =>
    apiRequest(`/api/recommendations/${encodeURIComponent(key)}/dismiss`, { ...options, method: "POST" }),

  startRefresh: (options?: CallOptions): Promise<RefreshJob> =>
    apiRequest("/api/recommendations/refresh", { ...options, method: "POST", schema: refreshJobSchema }),

  refreshProgress: (options?: CallOptions): Promise<RefreshJob> =>
    apiRequest("/api/recommendations/refresh", { ...options, schema: refreshJobSchema }),
};

export const COVER_WIDTHS = [160, 320, 640] as const;
export const RECOMMENDATION_COVER_WIDTHS = [160, 320] as const;

export function coverPath(id: number, version?: string | number | null, width?: number): string {
  const query = [
    ...(version === undefined || version === null ? [] : [`v=${encodeURIComponent(String(version))}`]),
    ...(width === undefined ? [] : [`w=${width}`]),
  ];
  const path = `/api/books/${id}/cover`;
  return query.length === 0 ? path : `${path}?${query.join("&")}`;
}

export function coverUrl(id: number, version?: string | number | null, width?: number): string {
  return apiUrl(coverPath(id, version, width));
}

export function coverSrcSet(id: number, version?: string | number | null): string {
  return COVER_WIDTHS.map((width) => `${coverUrl(id, version, width)} ${width}w`).join(", ");
}

export function recommendationCoverUrl(key: string, width: number): string {
  return apiUrl(`/api/recommendations/${encodeURIComponent(key)}/cover?w=${width}`);
}

export function recommendationCoverSrcSet(key: string): string {
  return RECOMMENDATION_COVER_WIDTHS.map((width) => `${recommendationCoverUrl(key, width)} ${width}w`).join(", ");
}
