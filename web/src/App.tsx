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
      <AuthGate>
        <AppShell />
        <ChangeUsernameDialog />
        <ThemeDialog />
        <ChangePasswordDialog />
        <WardLinkDialogs />
      </AuthGate>
      <OfflineNotice />
      <ToastHost />
      <UpdatePrompt />
    </>
  );
}
