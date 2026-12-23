import { createContext, createElement, useContext, type ReactNode } from "react";

interface RootProps {
  open?: boolean;
  onOpenChange?: (open: boolean, details: { reason: string; event: Event }) => void;
  children?: ReactNode;
}

interface PartProps {
  children?: ReactNode;
  onClick?: () => void;
}

/** A Base UI popup, as far as a test without a DOM needs one: a trigger, a root that is open or not, and its parts. */
export function popup() {
  const Root = createContext<RootProps>({});
  const Part = ({ children }: PartProps) => createElement("div", null, children);
  const Shown = ({ children }: PartProps) => {
    const { open } = useContext(Root);
    return open === false ? null : createElement("div", null, children);
  };
  return {
    Root: (props: RootProps) => createElement(Root.Provider, { value: props }, props.children),
    Trigger: ({ children }: PartProps) => {
      const { onOpenChange } = useContext(Root);
      const open = () => onOpenChange?.(true, { reason: "trigger-press", event: new Event("click") });
      return createElement("button", { type: "button", onClick: open }, children);
    },
    Portal: Shown,
    Positioner: Part,
    Popup: Part,
    Backdrop: () => null,
    Title: Part,
    Close: Part,
    Group: Part,
    GroupLabel: Part,
    Separator: () => null,
    Item: ({ children, onClick }: PartProps) => createElement("button", { type: "button", onClick }, children),
  };
}
