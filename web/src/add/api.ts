import { coverInfoSchema, lookupResponseSchema, type CoverInfo, type LookupResponse } from "@shelfmark/shared";
import { apiBlob, apiRequest, coverPath, isApiError } from "../api";
import { coverChanged } from "../books/store";
import type { CoverPlan } from "./types";

type CallOptions = { signal?: AbortSignal };

export function lookupIsbn(isbn: string, options: CallOptions = {}): Promise<LookupResponse> {
  return apiRequest("/api/lookup", { ...options, method: "POST", body: { isbn }, schema: lookupResponseSchema });
}

export async function fetchCover(bookId: number, url: string, options: CallOptions = {}): Promise<CoverInfo> {
  const info = await apiRequest(`/api/books/${bookId}/cover/fetch`, {
    ...options,
    method: "POST",
    body: { url },
    schema: coverInfoSchema,
  });
  coverChanged(bookId, info);
  return info;
}

export async function uploadCover(bookId: number, image: Blob, options: CallOptions = {}): Promise<CoverInfo> {
  const info = await apiRequest(`/api/books/${bookId}/cover`, {
    ...options,
    method: "PUT",
    body: image,
    schema: coverInfoSchema,
  });
  coverChanged(bookId, info);
  return info;
}

export async function removeCover(bookId: number, options: CallOptions = {}): Promise<void> {
  try {
    await apiRequest(`/api/books/${bookId}/cover`, { ...options, method: "DELETE" });
  } catch (error) {
    if (!isApiError(error, "not_found")) throw error;
  }
  coverChanged(bookId, null);
}

export async function copyCover(
  from: { id: number; coverUpdatedAt: string | null },
  toId: number,
  options: CallOptions = {},
): Promise<CoverInfo> {
  const image = await apiBlob(coverPath(from.id, from.coverUpdatedAt), options);
  return uploadCover(toId, image, options);
}

export type CoverOutcome = "stored" | "none" | "failed";

export async function attachCover(bookId: number, plan: CoverPlan, photo: Blob | null): Promise<CoverOutcome> {
  try {
    if (photo !== null) {
      await uploadCover(bookId, photo);
      return "stored";
    }
    switch (plan.kind) {
      case "none":
        return "none";
      case "copy":
        await copyCover({ id: plan.fromId, coverUpdatedAt: plan.coverUpdatedAt }, bookId);
        return "stored";
      case "candidates":
        for (const url of plan.urls) {
          try {
            await fetchCover(bookId, url);
            return "stored";
          } catch (error) {
            if (isApiError(error, "network") || isApiError(error, "signed_out")) throw error;
          }
        }
        return "failed";
    }
  } catch {
    return "failed";
  }
}
