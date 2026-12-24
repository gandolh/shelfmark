import { cn } from "../lib/cn";
import { clean, parseIsbn } from "@shelfmark/shared";
import { useId, useImperativeHandle, useRef, useState, type FormEvent, type ReactNode, type Ref } from "react";
import { Button } from "../components/Button";
import { AlertIcon } from "./icons";
import { isbnProblem } from "./words";

export interface IsbnFieldHandle {
  focus: () => void;
  /** The sheet of this number closes: the field lets go of it, and keeps any other text for the next lookup. */
  reset: (isbn13: string | null) => void;
}

export interface IsbnFieldProps {
  onSubmit: (isbn13: string) => void;
  ref?: Ref<IsbnFieldHandle>;
  label?: string;
  hint?: ReactNode;
  submitLabel?: string;
  keepFocus?: boolean;
  busy?: boolean;
  autoFocus?: boolean;
  draftOpen?: boolean;
  size?: "large" | "regular";
}

export function IsbnField({
  onSubmit,
  ref,
  label = "ISBN",
  hint = "10 or 13 digits, from the back cover or the copyright page. Hyphens are fine.",
  submitLabel = "Look up",
  keepFocus = true,
  busy = false,
  autoFocus,
  draftOpen = false,
  size = "large",
}: IsbnFieldProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => input.current?.focus(),
      reset: (isbn13) => {
        const held = parseIsbn(value);
        if (clean(value) === "" || (held.ok && held.isbn13 === isbn13)) {
          setValue("");
          setProblem(null);
        }
        input.current?.focus();
      },
    }),
    [value],
  );

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = parseIsbn(value);
    if (!parsed.ok) {
      setProblem(isbnProblem(value, parsed.reason));
      input.current?.focus();
      return;
    }
    setProblem(null);
    onSubmit(parsed.isbn13);
    if (keepFocus) input.current?.select();
    else input.current?.blur();
  };

  const wantsX = /^\d{9}$/.test(clean(value));
  const describedBy = `${id}-note`;

  return (
    <form
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 gap-y-1.5 [grid-template-areas:'label_label'_'box_submit'_'note_note']",
        size === "large" &&
          !draftOpen &&
          "max-md:grid-cols-[minmax(0,1fr)] max-md:[grid-template-areas:'label'_'box'_'note'_'submit']",
      )}
      onSubmit={submit}
      noValidate
    >
      <label className="block text-meta leading-meta font-semibold text-ink [grid-area:label]" htmlFor={`${id}-input`}>
        {label}
      </label>
      <div className="relative min-w-0 [grid-area:box]" data-invalid={problem !== null || undefined}>
        <input
          ref={input}
          id={`${id}-input`}
          className={cn(
            "h-control-large w-full appearance-none rounded-control border border-outline bg-surface pr-13 pl-4 text-(length:--text-isbn) tracking-[0.02em] tabular-nums focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-focus-ring aria-invalid:border-ink-2 aria-invalid:shadow-[inset_0_0_0_1px_var(--color-ink-2)] aria-invalid:outline-[1.5px] aria-invalid:outline-offset-[-1.5px] aria-invalid:outline-ink-2 focus-visible:aria-invalid:outline-2 focus-visible:aria-invalid:outline-offset-[0] focus-visible:aria-invalid:outline-focus-ring",
            size === "regular" && "text-input-phone tracking-[0.02em]",
          )}
          type="text"
          inputMode="numeric"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={24}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setProblem(null);
          }}
          aria-invalid={problem !== null}
          aria-describedby={problem || hint ? describedBy : undefined}
          autoFocus={autoFocus}
        />
        {wantsX && (
          <button
            type="button"
            className="absolute top-[50%] right-1.5 h-9 w-9 [transform:translateY(-50%)] rounded-control bg-control text-row-title font-semibold text-ink before:absolute before:-inset-1 before:content-[''] hover:bg-control-hover"
            aria-label="Type X, the last character of some ISBN-10s"
            onClick={() => {
              setValue((current) => `${current.trimEnd()}X`);
              input.current?.focus();
            }}
          >
            X
          </button>
        )}
      </div>
      <Button
        type="submit"
        variant={draftOpen ? "secondary" : "primary"}
        size="large"
        className={cn("[grid-area:submit]", size === "large" && !draftOpen && "max-md:mt-1.5")}
        aria-disabled={busy || undefined}
      >
        {submitLabel}
      </Button>
      {problem ? (
        <p
          key="problem"
          id={describedBy}
          className="flex items-start gap-1.5 text-small leading-tight font-semibold text-ink [grid-area:note] [&_svg]:-mt-0.25 [&_svg]:flex-none"
          role="alert"
        >
          <AlertIcon size={16} />
          {problem}
        </p>
      ) : (
        hint &&
        !draftOpen && (
          <p key="hint" id={describedBy} className="text-meta leading-meta text-muted [grid-area:note]">
            {hint}
          </p>
        )
      )}
    </form>
  );
}
