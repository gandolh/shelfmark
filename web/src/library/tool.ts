import { buttonClass } from "../components/Button";

const TOOL =
  "px-3 font-regular text-ink-2 hover:bg-control hover:text-ink aria-expanded:bg-accent-tint aria-expanded:font-semibold aria-expanded:text-on-accent-tint max-md:px-2 max-md:text-meta";

export function toolClass(extra?: string): string {
  return buttonClass({ variant: null, size: "regular" }, extra ? `${TOOL} ${extra}` : TOOL);
}
