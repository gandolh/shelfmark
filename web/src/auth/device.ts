const MARK_KEY = "shelfmark.signed-in";
const SIGNING_OUT_KEY = "shelfmark.signing-out";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // What can't be removed can't be read either.
  }
}

/**
 * Set while somebody is signed in on this device, and shared by its tabs. It holds the person's id and differs per
 * sign-in. The library's copy alone doesn't prove that nobody signed out: a tab can save its list late, and a browser
 * can refuse to delete.
 */
export function deviceMark(): string | null {
  return read(MARK_KEY);
}

export function personOf(mark: string | null): string | null {
  return mark === null ? null : mark.slice(mark.indexOf(" ") + 1);
}

export function setMark(person: string): void {
  try {
    localStorage.setItem(MARK_KEY, `${new Date().toISOString()} ${person}`);
  } catch {
    // Without a mark the app doesn't open offline.
  }
}

export function dropMark(): void {
  remove(MARK_KEY);
}

/** Leaves the mark of somebody else, who has signed in since. */
export function dropMarkOf(person: string): void {
  if (personOf(deviceMark()) === person) dropMark();
}

/** For a browser that stores nothing: the press then counts on this page. */
let unstored: string | null = null;

/** The id of the person who pressed Sign out, until the server has heard it. */
export function signingOut(): string | null {
  return read(SIGNING_OUT_KEY) ?? unstored;
}

/** The mark is longer than this, so without it a full storage has room. The mark goes at a sign-out anyway. */
export function keepSignOut(person: string): void {
  try {
    localStorage.setItem(SIGNING_OUT_KEY, person);
  } catch {
    dropMarkOf(person);
    try {
      localStorage.setItem(SIGNING_OUT_KEY, person);
    } catch {
      unstored = person;
    }
  }
}

/** Leaves the sign-out of somebody else, who can have pressed since. */
export function forgetSignOut(person: string): void {
  if (unstored === person) unstored = null;
  if (read(SIGNING_OUT_KEY) === person) remove(SIGNING_OUT_KEY);
}
