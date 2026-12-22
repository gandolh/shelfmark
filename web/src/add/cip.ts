import type { CipFields } from "../ocr/block";
import { joinAuthors, type FormField } from "./form";
import type { FormValues } from "./types";

export type CipValues = Partial<Record<FormField, string>>;

export function cipValues(fields: CipFields): CipValues {
  const out: CipValues = {};
  if (fields.title) out.title = fields.title;
  if (fields.subtitle) out.subtitle = fields.subtitle;
  if (fields.authors.length > 0) out.author = joinAuthors(fields.authors);
  if (fields.publisher) out.publisher = fields.publisher;
  if (fields.year !== null) out.year = String(fields.year);
  if (fields.isbn13) out.isbn = fields.isbn13;
  return out;
}

export function fillFromCip(
  values: FormValues,
  read: CipValues,
  filled: CipValues,
): { values: FormValues; filled: CipValues; changed: FormField[] } {
  const next = { ...values };
  const nowFilled: CipValues = {};
  for (const [field, value] of Object.entries(filled) as [FormField, string][]) {
    if (values[field] === value) nowFilled[field] = value;
  }
  const changed: FormField[] = [];
  for (const [field, value] of Object.entries(read) as [FormField, string][]) {
    const current = values[field];
    const free = current.trim() === "" || nowFilled[field] === current;
    if (!free) continue;
    nowFilled[field] = value;
    if (current !== value) {
      next[field] = value;
      changed.push(field);
    }
  }
  return { values: next, filled: nowFilled, changed };
}
