import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  useChangePassword,
  useSession,
  useSetLocalPassword,
  useWardResult,
  type AuthError,
} from "../../vendor/ward/ward-auth-react.js";
import { AuthField } from "../auth/Field";
import { AlertIcon } from "../auth/icons";
import { accountMessage } from "../auth/messages";
import "../auth/session";
import { Button } from "../components/Button";
import { useIsDesktop } from "../layout/viewport";
import { Dialog, DialogActions } from "../components/ui/Dialog";
import { dialogSwitch } from "./dialogSwitch";

const passwordDialog = dialogSwitch();

export function openChangePassword(): void {
  passwordDialog.show();
}

export const MIN_PASSWORD_LENGTH = 8;

export interface PasswordEntry {
  current: string;
  next: string;
  repeat: string;
}

export type PasswordProblems = Partial<Record<keyof PasswordEntry, string>>;

export function checkPasswords(entry: PasswordEntry, needsCurrent: boolean): PasswordProblems {
  const problems: PasswordProblems = {};
  if (needsCurrent && entry.current === "") problems.current = "Enter your current password.";
  if (entry.next.length < MIN_PASSWORD_LENGTH) problems.next = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  else if (entry.repeat !== entry.next) problems.repeat = "The new passwords don't match.";
  return problems;
}

export function ChangePasswordDialog() {
  const isOpen = passwordDialog.useOpen();
  const { result, clear } = useWardResult();
  const confirmed = result === "reauthenticated";

  useEffect(() => {
    if (confirmed) passwordDialog.set(true);
  }, [confirmed]);

  if (!isOpen) return null;
  return (
    <PasswordDialog
      onClose={() => {
        passwordDialog.set(false);
        if (confirmed) clear();
      }}
    />
  );
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
  const desktop = useIsDesktop();
  const session = useSession();
  const user = session.status === "signed_in" ? session.user : null;
  const hasPassword = user?.hasPassword ?? true;
  const change = useChangePassword();
  const local = useSetLocalPassword();

  let title = "Change password";
  let body;
  if (change.done || local.done) {
    title = local.done ? "Password set" : "Password changed";
    body = <Done desktop={desktop} onClose={onClose} />;
  } else if (hasPassword) {
    body = (
      <PasswordForm
        username={user?.username ?? ""}
        needsCurrent
        submitLabel="Change password"
        pending={change.pending}
        failure={change.error}
        desktop={desktop}
        onSubmit={(entry) => change.changePassword(entry.current, entry.next)}
        onEdit={change.reset}
        onCancel={onClose}
      />
    );
  } else if (local.reauthenticated) {
    title = "Set a password";
    body = (
      <PasswordForm
        username={user?.username ?? ""}
        needsCurrent={false}
        intro="Ward confirmed it's you. Choose a password for Shelfmark, so you can sign in without Ward too."
        submitLabel="Set password"
        pending={local.pending}
        failure={local.error}
        desktop={desktop}
        onSubmit={(entry) => local.setPassword(entry.next)}
        onEdit={local.reset}
        onCancel={onClose}
      />
    );
  } else {
    title = "Set a password";
    body = (
      <ConfirmWithWard
        pending={local.pending}
        failure={local.error}
        desktop={desktop}
        onConfirm={() => void local.reauthenticate()}
        onCancel={onClose}
      />
    );
  }

  return (
    <Dialog
      title={title}
      onClose={onClose}
      returnFocus={passwordDialog.takeReturnFocus}
      pending={change.pending || local.pending}
    >
      {body}
    </Dialog>
  );
}

interface PasswordFormProps {
  username: string;
  needsCurrent: boolean;
  intro?: string;
  submitLabel: string;
  pending: boolean;
  failure: AuthError | null;
  desktop: boolean;
  onSubmit: (entry: PasswordEntry) => Promise<boolean>;
  onEdit: () => void;
  onCancel: () => void;
}

const FIELDS = ["current", "next", "repeat"] as const;

function PasswordForm(props: PasswordFormProps) {
  const { username, needsCurrent, intro, submitLabel, pending, failure, desktop, onSubmit, onEdit, onCancel } = props;
  const [entry, setEntry] = useState<PasswordEntry>({ current: "", next: "", repeat: "" });
  const [problems, setProblems] = useState<PasswordProblems>({});
  const currentRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLInputElement>(null);
  const repeatRef = useRef<HTMLInputElement>(null);

  const update = (key: keyof PasswordEntry) => (event: { target: { value: string } }) => {
    setEntry((value) => ({ ...value, [key]: event.target.value }));
    if (problems[key]) setProblems((value) => ({ ...value, [key]: undefined }));
    onEdit();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const found = checkPasswords(entry, needsCurrent);
    setProblems(found);
    const first = FIELDS.find((key) => found[key] !== undefined);
    if (first !== undefined) {
      ({ current: currentRef, next: nextRef, repeat: repeatRef })[first].current?.focus();
      return;
    }
    void onSubmit(entry).then((saved) => {
      if (saved || !needsCurrent) return;
      setEntry((value) => ({ ...value, current: "" }));
      currentRef.current?.focus();
    });
  };

  const wrongCurrent = failure?.code === "invalid_credentials";
  const currentError = problems.current ?? (failure !== null && wrongCurrent ? accountMessage(failure) : undefined);
  const blockFailure = failure !== null && !wrongCurrent ? accountMessage(failure) : null;

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      {intro && <p className="text-body leading-body text-ink-2">{intro}</p>}
      <input
        className="sr-only"
        type="text"
        name="username"
        autoComplete="username"
        value={username}
        readOnly
        tabIndex={-1}
        aria-hidden="true"
      />
      {needsCurrent && (
        <AuthField
          ref={currentRef}
          label="Current password"
          type="password"
          autoComplete="current-password"
          data-autofocus
          value={entry.current}
          error={currentError}
          onChange={update("current")}
        />
      )}
      <AuthField
        ref={nextRef}
        label="New password"
        type="password"
        autoComplete="new-password"
        data-autofocus={needsCurrent ? undefined : true}
        value={entry.next}
        error={problems.next}
        hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        onChange={update("next")}
      />
      <AuthField
        ref={repeatRef}
        label="New password, again"
        type="password"
        autoComplete="new-password"
        value={entry.repeat}
        error={problems.repeat}
        onChange={update("repeat")}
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
          {pending ? "Saving…" : submitLabel}
        </Button>
      </DialogActions>
    </form>
  );
}

function ConfirmWithWard(props: {
  pending: boolean;
  failure: AuthError | null;
  desktop: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { pending, failure, desktop, onConfirm, onCancel } = props;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body leading-body text-ink-2">
        You sign in with Ward, and Shelfmark has no password for you yet. Confirm it's you with your Ward password, then
        choose one here, so you can still sign in while Ward is down.
      </p>
      {failure !== null && (
        <p
          className="flex items-start gap-2 rounded-control bg-field px-3 py-2.5 text-meta leading-tight font-semibold text-ink [&_svg]:-mt-0.25 [&_svg]:flex-none"
          role="alert"
        >
          <AlertIcon />
          <span className="min-w-0 flex-1">{accountMessage(failure)}</span>
        </p>
      )}
      <DialogActions desktop={desktop} onCancel={onCancel}>
        <Button
          variant="primary"
          size={desktop ? "regular" : "large"}
          block={!desktop}
          disabled={pending}
          data-autofocus
          onClick={onConfirm}
        >
          {pending ? "Opening Ward…" : "Confirm with Ward"}
        </Button>
      </DialogActions>
    </div>
  );
}

function Done({ desktop, onClose }: { desktop: boolean; onClose: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-body leading-body text-ink-2" role="status">
        You're still signed in here. Shelfmark signed you out everywhere else; use the new password there.
      </p>
      <div className="mt-1.5 flex items-center justify-end gap-3">
        <Button variant="primary" size={desktop ? "regular" : "large"} block={!desktop} autoFocus onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  );
}
