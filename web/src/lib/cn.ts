import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "title",
        "title-phone",
        "wordmark",
        "heading",
        "row-title",
        "action-large",
        "input-phone",
        "body",
        "meta",
        "small",
        "label",
        "tab",
      ],
      "font-weight": ["regular", "semibold", "bold"],
      tracking: ["title", "wordmark"],
      leading: ["body", "phone", "tight", "title", "heading", "row-title", "meta", "label"],
      spacing: [
        "touch",
        "control",
        "control-large",
        "segment",
        "segment-small",
        "topbar",
        "tabbar",
        "gutter-desktop",
        "gutter-phone",
      ],
      container: ["page"],
      radius: ["cover", "segment", "menu-item", "control", "field", "track", "menu", "container", "sheet", "pill"],
      shadow: ["cover", "float"],
      font: ["sans", "book"],
    },
    classGroups: {
      z: [{ z: ["bar", "float"] }],
    },
  },
  override: {
    conflictingClassGroups: { "font-size": [] },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
