import { LeaveGuard } from "../components/LeaveDialog";
import { cn } from "../lib/cn";
import { useId, useState, type FormEvent, type InputHTMLAttributes, type ReactNode, type Ref } from "react";
import { Button } from "../components/Button";
import type { CipFields } from "../ocr/block";
import { cipValues, fillFromCip, type CipValues } from "./cip";
import { CipReader } from "./CipReader";
import { CoverCapture, type CoverPhoto } from "./CoverCapture";
import { firstInvalid, readForm, type FormErrors, type FormField, type FormFields } from "./form";
import type { FormValues } from "./types";
import { AlertIcon } from "./icons";
import { ShelfPicker } from "./ShelfPicker";
import { StatusPicker } from "./StatusPicker";

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  optional?: boolean;
  error?: string;
  hint?: ReactNode;
  ref?: Ref<HTMLInputElement>;
  className?: string;
}

export function TextField({ label, optional, error, hint, ref, className, ...input }: TextFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label className="block text-label leading-tight font-semibold text-muted" htmlFor={id}>
        {label}
        {optional && <span className="ml-1.5 font-regular">optional</span>}
      </label>
      <input
        {...input}
        ref={ref}
        id={id}
        className="h-10.5 w-full appearance-none rounded-control border border-outline bg-field px-3 text-input-phone text-ink focus-visible:outline-2 focus-visible:outline-offset-[0] focus-visible:outline-focus-ring aria-invalid:outline-[1.5px] aria-invalid:outline-offset-[-1.5px] aria-invalid:outline-ink-2 focus-visible:aria-invalid:outline-2 focus-visible:aria-invalid:outline-offset-[0] focus-visible:aria-invalid:outline-focus-ring data-filled:bg-accent-tint-soft data-filled:shadow-[inset_0_0_0_1.5px_var(--color-accent)] max-md:h-touch"
        aria-invalid={error !== undefined}
        aria-describedby={note ? noteId : undefined}
      />
      {error !== undefined ? (
        <p
          id={noteId}
          className="flex items-start gap-1.5 text-small leading-tight font-semibold text-ink [&_svg]:-mt-0.25 [&_svg]:flex-none"
        >
          <AlertIcon size={16} />
          {error}
        </p>
      ) : (
        hint && (
          <p id={noteId} className="text-small leading-tight text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function FailureLine({ children }: { children: ReactNode }) {
  return (
    <p
      className="flex items-start gap-1.5 rounded-control bg-field px-3 py-2.5 text-meta leading-tight font-semibold text-ink [&_svg]:flex-none"
      role="alert"
    >
      <AlertIcon size={18} />
      {children}
    </p>
  );
}

export interface ManualFormProps {
  initial: FormValues;
  shelves: readonly string[];
  onSubmit: (fields: FormFields, photo: CoverPhoto | null) => void;
  submitLabel: string;
  saving?: boolean;
  failure?: string | null;
  intro?: ReactNode;
  coverPrompt?: ReactNode | null;
  secondary?: ReactNode;
  autoFocus?: boolean;
  showIsbn?: boolean;
}

export function ManualForm({
  initial,
  shelves,
  onSubmit,
  submitLabel,
  saving = false,
  failure,
  intro,
  coverPrompt = "No cover found. Take a photo of the front.",
  secondary,
  autoFocus,
  showIsbn = true,
}: ManualFormProps) {
  const [start] = useState(initial);
  const [values, setValues] = useState(start);
  const [errors, setErrors] = useState<FormErrors>({});
  const [photo, setPhoto] = useState<CoverPhoto | null>(null);
  const [filled, setFilled] = useState<CipValues>({});
  const changed = photo !== null || JSON.stringify(values) !== JSON.stringify(start);

  const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (key in errors) setErrors(({ [key as FormField]: _gone, ...rest }) => rest);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const read = readForm(values);
    if (!read.ok) {
      setErrors(read.errors);
      const first = firstInvalid(read.errors);
      const field = first && event.currentTarget.elements.namedItem(first);
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }
    onSubmit(read.fields, photo);
  };

  const text = (key: FormField) => {
    const fromCip = filled[key] !== undefined && filled[key] === values[key];
    return {
      name: key,
      value: values[key],
      onChange: (event: { target: { value: string } }) => set(key, event.target.value),
      error: errors[key],
      ...(fromCip ? { "data-filled": "", hint: "From the CIP block: check it." } : {}),
    };
  };

  const fillFromBlock = (fields: CipFields): FormField[] => {
    const { isbn, ...rest } = cipValues(fields);
    const read = showIsbn && isbn !== undefined ? { ...rest, isbn } : rest;
    const out = fillFromCip(values, read, filled);
    setValues(out.values);
    setFilled(out.filled);
    setErrors((current) => {
      const kept = { ...current };
      for (const field of out.changed) delete kept[field];
      return kept;
    });
    return out.changed;
  };

  return (
    <>
      <form className="flex flex-col gap-3.5" onSubmit={submit} noValidate aria-busy={saving || undefined}>
        {intro}
        <fieldset className="flex min-w-0 flex-col gap-3.5" disabled={saving}>
          <CipReader onRead={fillFromBlock} disabled={saving} />
          <TextField
            label="Title"
            {...text("title")}
            required
            autoFocus={autoFocus}
            autoCapitalize="sentences"
            autoComplete="off"
          />
          <TextField label="Subtitle" optional {...text("subtitle")} autoCapitalize="sentences" autoComplete="off" />
          <TextField label="Author" optional {...text("author")} autoCapitalize="words" autoComplete="off" />
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-2.5">
            <TextField label="Publisher" optional {...text("publisher")} autoCapitalize="words" autoComplete="off" />
            <TextField
              label="Year"
              optional
              {...text("year")}
              className="tabular-nums"
              inputMode="numeric"
              maxLength={4}
              autoComplete="off"
            />
          </div>
          {showIsbn && (
            <TextField
              label="ISBN"
              optional
              {...text("isbn")}
              className="md:max-w-70"
              inputMode="numeric"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={24}
            />
          )}
          <ShelfPicker value={values.shelf} onChange={(shelf) => set("shelf", shelf)} shelves={shelves} />
          <StatusPicker value={values.status} onChange={(status) => set("status", status)} />
          {coverPrompt !== null && (
            <CoverCapture photo={photo} onChange={setPhoto} prompt={coverPrompt} disabled={saving} />
          )}
        </fieldset>
        {failure && <FailureLine>{failure}</FailureLine>}
        <div className="flex flex-col gap-3.5 in-data-[floating]:sticky in-data-[floating]:bottom-[-16px] in-data-[floating]:z-1 in-data-[floating]:-mx-4 in-data-[floating]:-mb-4 in-data-[floating]:border-t in-data-[floating]:border-hairline in-data-[floating]:bg-surface in-data-[floating]:px-4 in-data-[floating]:pt-3 in-data-[floating]:pb-4">
          <Button type="submit" variant="primary" size="large" block aria-disabled={saving || undefined}>
            {saving ? "Saving…" : submitLabel}
          </Button>
          {secondary && <div className="-mt-1 flex justify-center gap-3">{secondary}</div>}
        </div>
      </form>
      <LeaveGuard changed={changed} saving={saving} text="This book isn't saved yet." />
    </>
  );
}
