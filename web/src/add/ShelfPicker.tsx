import { useId, useRef, useState, type KeyboardEvent } from "react";
import { Toggle, ToggleGroup } from "../components/ui/ToggleGroup";
import { PlusIcon } from "./icons";
import { matchShelf, normalizeShelf } from "./shelves";
import { isComposingKey } from "../lib/ime";

export interface ShelfPickerProps {
  value: string | null;
  onChange: (shelf: string | null) => void;
  shelves: readonly string[];
  limit?: number;
  label?: string;
  disabled?: boolean;
}

export function ShelfPicker({ value, onChange, shelves, limit = 6, label = "Shelf", disabled }: ShelfPickerProps) {
  const id = useId();
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const before = useRef<string | null>(null);

  const recent = shelves.slice(0, limit);
  const chips = value !== null && !writing && !recent.includes(value) ? [value, ...recent] : recent;
  const more = shelves.length > limit;

  const open = () => {
    before.current = value;
    setText("");
    setWriting(true);
    onChange(null);
  };

  const type = (next: string) => {
    setText(next);
    const shelf = normalizeShelf(next);
    onChange(shelf === null ? null : matchShelf(shelf, shelves));
  };

  const close = () => {
    setWriting(false);
    setText("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      if (isComposingKey(event)) return;
      event.preventDefault();
      close();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onChange(before.current);
      close();
    }
  };

  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="block text-label leading-label font-semibold text-muted">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        <ToggleGroup
          aria-label={label}
          className="contents"
          value={writing ? null : value}
          onChoose={(next) => {
            close();
            onChange(next);
          }}
        >
          {chips.map((shelf) => (
            <Toggle
              key={shelf}
              value={shelf}
              className="relative inline-flex min-h-9 max-w-full cursor-pointer items-center gap-1.5 rounded-pill bg-control px-4 text-meta leading-meta text-ink transition-[background-color,color] duration-(--duration-fast) ease-out select-none hover:bg-control-hover in-[fieldset:disabled]:cursor-default in-[fieldset:disabled]:opacity-45 has-checked:bg-accent-tint has-checked:font-semibold has-checked:text-on-accent-tint has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus-ring aria-pressed:bg-accent-tint aria-pressed:font-semibold aria-pressed:text-on-accent-tint max-md:min-h-control-large max-md:before:absolute max-md:before:inset-x-0 max-md:before:-inset-y-1 max-md:before:content-['']"
            >
              <span
                className="inline-flex min-w-0 flex-col after:pointer-events-none after:invisible after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-label)] after:select-none"
                data-label={shelf}
              >
                {shelf}
              </span>
            </Toggle>
          ))}
        </ToggleGroup>
        {writing ? (
          <span className="relative inline-flex min-h-9 w-[min(100%,260px)] max-w-full cursor-text items-center gap-1.5 rounded-pill bg-field text-meta leading-meta text-ink transition-[background-color,color] duration-(--duration-fast) ease-out select-none hover:bg-field in-[fieldset:disabled]:cursor-default in-[fieldset:disabled]:opacity-45 has-checked:bg-accent-tint has-checked:font-semibold has-checked:text-on-accent-tint has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus-ring aria-pressed:bg-accent-tint aria-pressed:font-semibold aria-pressed:text-on-accent-tint max-md:min-h-control-large max-md:min-h-touch max-md:before:absolute max-md:before:inset-x-0 max-md:before:-inset-y-1 max-md:before:content-[none]">
            <input
              className="h-9 w-full appearance-none rounded-[inherit] bg-transparent px-3.5 text-input-phone text-ink focus-visible:outline-2 focus-visible:outline-offset-[0] focus-visible:outline-focus-ring max-md:min-h-touch"
              type="text"
              value={text}
              onChange={(event) => type(event.target.value)}
              onKeyDown={onKeyDown}
              onBlur={() => {
                if (normalizeShelf(text) === null) close();
              }}
              list={`${id}-shelves`}
              aria-label="New shelf"
              aria-describedby={`${id}-hint`}
              placeholder="Room · shelf"
              autoComplete="off"
              autoCapitalize="sentences"
              enterKeyHint="done"
              autoFocus
            />
            <datalist id={`${id}-shelves`}>
              {shelves.map((shelf) => (
                <option key={shelf} value={shelf} />
              ))}
            </datalist>
          </span>
        ) : (
          <button
            type="button"
            className="relative inline-flex min-h-9 max-w-full cursor-pointer items-center gap-1.5 rounded-pill bg-transparent px-4 pl-3 text-meta leading-meta text-ink-2 shadow-none [outline:1px_dashed_var(--color-outline)] outline-offset-[-1px] transition-[background-color,color] duration-(--duration-fast) ease-out select-none hover:bg-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring in-[fieldset:disabled]:cursor-default in-[fieldset:disabled]:opacity-45 has-checked:bg-accent-tint has-checked:font-semibold has-checked:text-on-accent-tint has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus-ring aria-pressed:bg-accent-tint aria-pressed:font-semibold aria-pressed:text-on-accent-tint max-md:min-h-control-large max-md:before:absolute max-md:before:inset-x-0 max-md:before:-inset-y-1 max-md:before:content-['']"
            onClick={open}
          >
            <PlusIcon size={16} />
            {more ? "Other shelf" : "New shelf"}
          </button>
        )}
      </div>
      {writing && (
        <p className="mt-1.5 text-small leading-tight text-muted" id={`${id}-hint`}>
          Room, then shelf: Living room · A2. A dash works too.
        </p>
      )}
    </fieldset>
  );
}
