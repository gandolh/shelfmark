import { useRef, useState, type FormEvent } from "react";
import { useRenameUser, useSession, type AuthError } from "../../vendor/ward/ward-auth-react.js";
import { AuthField } from "../auth/Field";
import { AlertIcon } from "../auth/icons";
import { accountMessage } from "../auth/messages";
import "../auth/session";
import { Button } from "../components/Button";
import { useIsDesktop } from "../layout/viewport";
import { Dialog, DialogActions } from "../components/ui/Dialog";
import { dialogSwitch } from "./dialogSwitch";

const usernameDialog = dialogSwitch();

export function openChangeUsername(): void {
  usernameDialog.show();
}

export function checkUsername(next: string, current: string): string | undefined {
  const name = next.trim();
  if (name === "") return "Enter a username.";
  if (name === current) return "That's already your username.";
  return undefined;
}

const NAME_CODES = new Set(["invalid_username", "username_taken"]);

export function ChangeUsernameDialog() {
  if (!usernameDialog.useOpen()) return null;
  return <UsernameDialog onClose={() => usernameDialog.set(false)} />;
}

function UsernameDialog({ onClose }: { onClose: () => void }) {
  const desktop = useIsDesktop();
  const session = useSession();
  const username = session.status === "signed_in" ? session.user.username : "";
  const rename = useRenameUser();

  return (
    <Dialog
      title={rename.done ? "Username changed" : "Change username"}
      onClose={onClose}
      returnFocus={usernameDialog.takeReturnFocus}
      pending={rename.pending}
    >
      {rename.done ? (
        <Done username={username} desktop={desktop} onClose={onClose} />
      ) : (
        <UsernameForm
          current={username}
          pending={rename.pending}
          failure={rename.error}
          desktop={desktop}
          onSubmit={rename.renameUser}
          onEdit={rename.reset}
          onCancel={onClose}
        />
      )}
    </Dialog>
  );
}

interface UsernameFormProps {
  current: string;
  pending: boolean;
  failure: AuthError | null;
  desktop: boolean;
  onSubmit: (username: string) => Promise<boolean>;
  onEdit: () => void;
  onCancel: () => void;
}

function UsernameForm({ current, pending, failure, desktop, onSubmit, onEdit, onCancel }: UsernameFormProps) {
  const [name, setName] = useState(current);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const fieldRef = useRef<HTMLInputElement>(null);
  const selected = useRef(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const found = checkUsername(name, current);
    setProblem(found);
    if (found !== undefined) {
      fieldRef.current?.focus();
      return;
    }
    void onSubmit(name.trim()).then((saved) => {
      if (!saved) fieldRef.current?.focus();
    });
  };

  const aboutName = failure !== null && NAME_CODES.has(failure.code);
  const fieldError = problem ?? (failure !== null && aboutName ? accountMessage(failure) : undefined);
  const blockFailure = failure !== null && !aboutName ? accountMessage(failure) : null;

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <AuthField
        ref={fieldRef}
        label="Username"
        type="text"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        data-autofocus
        value={name}
        error={fieldError}
        hint="You sign in with it. Capital letters don't matter there."
        onFocus={(event) => {
          if (selected.current) return;
          selected.current = true;
          event.currentTarget.select();
        }}
        onChange={(event) => {
          setName(event.target.value);
          setProblem(undefined);
          onEdit();
        }}
      />
      {blockFailure !== null && (
        <p
          className="flex items-start gap-2 rounded-control bg-field px-3 py-2.5 text-meta leading-tight font-semibold text-ink [&_svg]:-mt-0.25 [&_svg]:flex-none"
          role="alert"
        >
          <AlertIcon />
          <span className="min-w-0 flex-1">{blockFailure}</span>
        </p>
      )}
      <DialogActions desktop={desktop} onCancel={onCancel}>
        <Button
          type="submit"
          variant="primary"
          size={desktop ? "regular" : "large"}
          block={!desktop}
          disabled={pending}
        >
          {pending ? "Saving…" : "Change username"}
        </Button>
      </DialogActions>
    </form>
  );
}

function Done({ username, desktop, onClose }: { username: string; desktop: boolean; onClose: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body leading-body text-ink-2" role="status">
        You're now <strong>{username}</strong>. Sign in with that name from now on; you're still signed in everywhere.
        If your browser saved your password, it may still list it under the old name.
      </p>
      <div className="mt-1.5 flex items-center justify-end gap-3">
        <Button variant="primary" size={desktop ? "regular" : "large"} block={!desktop} autoFocus onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  );
}
