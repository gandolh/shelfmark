import { cn } from "../../lib/cn";
import { SHEET } from "../Sheet";
import { Toast } from "@base-ui/react/toast";
import { Button } from "../Button";

const manager = Toast.createToastManager();

export interface NotifyOptions {
  title: string;
  timeout?: number;
  action?: { label: string; onClick: () => void };
}

export function notify({ title, timeout = 0, action }: NotifyOptions): string {
  return manager.add({
    title,
    timeout,
    actionProps: action ? { children: action.label, onClick: action.onClick } : undefined,
  });
}

export function dismiss(id?: string): void {
  manager.close(id);
}

export function ToastHost() {
  return (
    <Toast.Provider toastManager={manager} limit={1}>
      <Toast.Portal>
        <Toast.Viewport className="pointer-events-none fixed inset-0 z-float">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

function ToastList() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      className={cn(
        SHEET,
        "pointer-events-auto bottom-[calc(var(--spacing-tabbar)+env(safe-area-inset-bottom)+12px)] flex-row items-center justify-between md:right-6 md:bottom-6 md:left-auto md:mx-0 md:w-90",
      )}
    >
      <Toast.Title className="text-body font-semibold text-ink" />
      <Toast.Action render={<Button variant="primary" size="compact" />} />
    </Toast.Root>
  ));
}
