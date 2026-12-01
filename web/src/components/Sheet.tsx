import { cn } from "../lib/cn";
import type { HTMLAttributes, ReactNode } from "react";

export const SHEET =
  "absolute right-3 bottom-3 left-3 z-bar mx-auto flex max-h-[calc(100%-24px)] max-w-110 flex-col gap-3.5 overflow-y-auto rounded-sheet bg-surface p-4 text-ink shadow-float motion-safe:animate-sheet-in";

export interface SheetProps extends HTMLAttributes<HTMLElement> {
  label?: string;
  children: ReactNode;
}

export function Sheet({ label, className, children, ...rest }: SheetProps) {
  return (
    <section aria-label={label} {...rest} className={cn(SHEET, className)}>
      {children}
    </section>
  );
}
