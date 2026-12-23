import type { BookCreate, LookupResponse, LookupSource, Status } from "@shelfmark/shared";
import type { OfflineAnswer } from "../offline/library";

export type Mode = "scan" | "isbn" | "manual";

export type CoverPlan =
  | { kind: "candidates"; urls: readonly string[] }
  | { kind: "copy"; fromId: number; coverUpdatedAt: string | null }
  | { kind: "none" };

export type Details = Omit<BookCreate, "shelf" | "status" | "collection">;

export interface Proposal {
  details: Details;
  origin: readonly LookupSource[] | "copy";
  cover: CoverPlan;
}

export interface FormBase {
  details: Partial<Details>;
  cover: CoverPlan;
}

export type FormInitial = Omit<FormValues, "shelf"> & { shelf?: string | null };

export type FormReason = "manual" | "not-found" | "untitled" | "edit" | "barcode" | "failed" | "copy";

export interface SaveState {
  saving: boolean;
  failure: Failure | null;
}

export type Step =
  | { kind: "ready"; id: number }
  | { kind: "typing"; id: number; code: string }
  /** `again` after a press on "Try again", which asks for the session first when it hasn't answered yet. */
  /** `slow`: the lookup has taken long, and this is what the device's copy says of the book; null without a copy. */
  | { kind: "looking"; id: number; isbn13: string; again?: true; slow?: OfflineAnswer | null }
  | { kind: "other"; id: number; code: string }
  | { kind: "failed"; id: number; isbn13: string; failure: Failure }
  | { kind: "offline"; id: number; isbn13: string; answer: OfflineAnswer }
  | { kind: "owned"; id: number; lookup: LookupResponse }
  | { kind: "wishlisted"; id: number; lookup: LookupResponse; save: SaveState; shelf?: string | null }
  | {
      kind: "found";
      id: number;
      lookup: LookupResponse | null;
      proposal: Proposal;
      save: SaveState;
      shelf?: string | null;
    }
  | { kind: "queue"; id: number }
  | {
      kind: "form";
      id: number;
      reason: FormReason;
      lookup: LookupResponse | null;
      initial: FormInitial;
      base: FormBase;
      save: SaveState;
    };

export type StepKind = Step["kind"];

export type Notice =
  | { id: number; kind: "saved"; bookId: number; title: string; outcome?: SavedOutcome }
  | { id: number; kind: "cover-failed"; bookId: number; title: string }
  | { id: number; kind: "queued"; isbn13: string; outcome: QueueOutcome };

export type QueueOutcome = "queued" | "already" | "failed";

export type SavedOutcome = "wishlist" | "bought";

export interface FlowState {
  mode: Mode;
  step: Step;
  next: number;
  added: number;
  lastShelf: string | null | undefined;
  notice: Notice | null;
  queued: { id: number; shelf: string | null } | null;
}

export interface FormValues {
  title: string;
  subtitle: string;
  author: string;
  publisher: string;
  year: string;
  isbn: string;
  shelf: string | null;
  status: Status;
}

export interface Failure {
  message: string;
  network: boolean;
}
