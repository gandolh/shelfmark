import { ChangePasswordDialog } from "./account/ChangePassword";
import { ChangeUsernameDialog } from "./account/ChangeUsername";
import { ThemeDialog } from "./account/ThemeDialog";
import { WardLinkDialogs } from "./account/WardLinkDialog";
import { AuthGate } from "./auth/AuthGate";
import { ToastHost } from "./components/ui/Toast";
import { AppShell } from "./layout/AppShell";
import { OfflineNotice } from "./pwa/OfflineNotice";
import { UpdatePrompt } from "./pwa/UpdatePrompt";

export function App() {
  return (
    <>
      {/* One screen high between them: on a phone the offline notice takes a row, and the page gets what is left. */}
      <div className="flex min-h-dvh flex-col max-md:[&>[data-offline-notice]~main]:pt-[max(7vh,80px)] [&>main]:min-h-0 [&>main]:flex-1">
        <OfflineNotice />
        <AuthGate>
          <AppShell />
          <ChangeUsernameDialog />
          <ThemeDialog />
          <ChangePasswordDialog />
          <WardLinkDialogs />
        </AuthGate>
      </div>
      <ToastHost />
      <UpdatePrompt />
    </>
  );
}
