---
summary: What Shelfmark does without a network, with a server that fails or one that doesn't answer. The library's copy in IndexedDB and what Add a book answers from it, how the app opens before the session has answered (the signed-in mark in localStorage, why the copy alone isn't enough, calls held until the first answer, when the session is asked again, how somebody on the copy gets to the sign-in page), a sign-out that waits until the server has heard it, what stays when Ward can't be asked, whose a waiting scan is, and the offline scan queue with what its checked model found.
updated: 2026-12-28
---

# Offline

The app shell and the scanner work offline, but the answer to a scan is the server's
(`POST /api/lookup`), and the service worker keeps every API call network-only. So the page
keeps its own copy of the library in IndexedDB ([`web/src/offline/`](../../web/src/offline/library.ts)):
`{ isbn13, title, shelf, collection }` per book with an ISBN, one record rewritten whole
(with `savedAt` and the mark of its sign-in, below) each time the book list loads or changes, and cleared once the
server has heard a sign-out.

When a lookup fails with a `network` error (no answer at all; a 4xx or 5xx is the server
answering and stays a failure), `AddBookPage` reads the copy and the flow enters the
`offline` step: "Already on Living room · A2", "On your wishlist" or "Not in your library",
with "This is the offline answer ... as of <date>". It offers no save, only the next scan
and "Try again online". With no copy (a device that never loaded the library, or after sign
out) the step is the ordinary failed one, saying the offline check needs one visit online
first. Only books with an ISBN are in the copy, and a book added on another device appears
once this one loads the library again, as it does when the page comes back after 30 seconds.

**A slow lookup** (brief 57) doesn't fail and doesn't answer. After 3.5 seconds (`web/src/add/slow.ts`) the line under
the ISBN says what the copy knows and that the lookup goes on: "Already on Living room · A2: The Odyssey. Still looking
online." or "Not in your library, says this device. Still looking online.". The answer is a fact of the `looking` step,
so nothing is offered to save or to keep for later, and the server's answer replaces it whenever it comes. Without a
copy the line stays "Still looking. Open Library can take a few seconds.".

## Opened before the session answered

Since 2026-12-22 the app also opens when the session fails or hasn't answered after five seconds, on a device that has
both the copy and a mark in `localStorage` (`shelfmark.signed-in`). `screenFor` in
[`AuthGate.tsx`](../../web/src/auth/AuthGate.tsx) decides, [`session.ts`](../../web/src/auth/session.ts) keeps the mark,
and [`device.ts`](../../web/src/auth/device.ts) stores it. Without both, the screens are the closed ones.

- **What the mark is for.** The copy says what is in the library, and the mark says who is signed in and since when
  (`<when> <person id>`), and the copy carries the mark its list was asked under. `loadLibraryCopy` returns nothing
  unless the two are the same.
- **When the mark changes.** It goes when Sign out is pressed, before the request, and when the server says that the
  session is over (no reason, or `ward_session_ended`). That answer clears the mark and the copy, whoever they belong
  to. The answer to a press on Sign out leaves the mark of somebody else, who has signed in since. A "signed in" answer
  sets the mark when it is missing or somebody else's, and a password sign-in always does. An answer to a request that
  was made under another mark is asked for again.
- **A tab that finds another mark than its own loads itself anew,** and sends nothing meanwhile. It compares on
  `storage`, `pageshow` and `visibilitychange`, because a page in the back/forward cache hears nothing.
- **Until the first answer, every API call fails at once as `network`** (`holdCalls` in
  [`api.ts`](../../web/src/api.ts)). So the pages do what they do without a signal, also with a server that answers 502
  or nothing. After the first answer calls go out as always, and a 502 is a failed lookup again.
- **The session is asked again** on `online`, when the page comes back to the front, and before a "Try again". A request
  older than five seconds is given up for the new one, and any request after 30 seconds. An answer that comes earlier
  counts. On "signed in" the page stays as it is, the books and the saved views load, and the queue starts.

**From the copy to the sign-in page.** Somebody who opened the copy from the sign-in page is signed out in an open app.
Since 2026-12-25 a notice at the top of every page says "You’re not signed in." with "Sign in" beside it. `noticeFor` in
[`OfflineNotice.tsx`](../../web/src/pwa/OfflineNotice.tsx) decides: without a network only the offline one shows, because
signing in needs one, and at `/login` there is none. A press keeps the page (`rememberReturnPath`) and goes through the
router. So a typed form asks first, and the sign-in ends on the page where the button was pressed.

## A sign-out the server hasn't heard

Since 2026-12-23 a press on Sign out is kept (`shelfmark.signing-out`, the person's id) before the mark goes, and every
tab is closed while it is there. The key is shorter than the mark, so in a full storage the mark goes first and the key
takes its room. [`lateSignOut.ts`](../../web/src/auth/lateSignOut.ts) finishes the sign-out before the next session
request, and before a sign-in by password or through Ward:

1. It asks for the session. Nobody's or somebody else's means that the sign-out was heard, or that another sign-in took
   its place, so nothing is ended.
2. Otherwise it sends the sign-out. No answer or a 500 leaves it for the next time. A 4xx other than 409 drops it and
   the app opens again, at the latest when the 30 seconds are over: nothing may keep it closed for good.
3. The covers, the copy, that person's scans and then the key go. A mark, a copy and a key of somebody who has signed in
   since stay.

**Every sign-out names its person,** by the id in the mark, in the header `x-shelfmark-person`. The server compares it
with the session of the cookie ([`guard.ts`](../../server/src/plugins/auth/guard.ts)) and answers 409 when that is
somebody else's, whose session and cookie stay. It looks only in its own database, so this works while Ward is down, and
a request without the header ends the session of its cookie. On the 409 the page lets its own sign-out go without a
message: its person is signed out here, because another one has taken their place.

**No answer empties the session cookie** (ward-auth 1.5.0). The server deletes the session, and the cookie that stays in
the browser opens nothing: the next session answer says that nobody is signed in. An unlinking of Ward that ends the
session doesn't renew the cookie either. The next sign-in writes over it, and otherwise the browser drops it when its
time is over.

A server that can't ask Ward can't say whose session it is. Then the sign-out is kept, the sign-in page is open, and
every session request asks again. A password sign-in goes through: the server ends the session that the new one
replaces, so the sign-out is done with it. "Sign in with Ward" waits until the sign-out is finished, so that none is left
when that person comes back, and the page doesn't offer the copy. A page that held somebody's lists forgets their scans
when it shows the sign-in page.

**A page keeps the name of its person** after the session is over, however it ended. When somebody else signs in on it,
the page loads itself anew, so the search and the ticked books start empty. The same person's sign-in goes on where
they were.

Two tabs take turns through `navigator.locks`. Without them both can send it, which ends one session twice. A press
sends its request at once when no other tab has its turn and the device has the mark of the page. Otherwise it goes the
way above, because somebody else can have signed in: a password sign-in has its turn until its whole answer is in. A
press whose request failed asks for the session, so it goes the same way. Its request is given up after 30 seconds like
any other, also when the page has asked for the session since, and its turn ends with it.

## When Ward can't be asked

For a session that began at Ward the server asks Ward. With no answer from it the server refuses the session and keeps
it (`ward_unavailable`). So the sign-in page comes, and the mark, the copy and the scans stay. "Check a book without
signing in" opens the app as it is without a network, with every call held. `/login` shows the sign-in page meanwhile,
and the same button leads back. The session is asked again when the page comes back to the front, and a good answer opens
the app as it was. `/login` leads into the app for somebody who is signed in, and on a copy whose session has no answer.

## The scan queue

On the offline answer for a book not in the copy (and on the no-copy failed step), "Look it
up later" keeps `{ isbn13, scannedAt, shelf, owner }` in a second IndexedDB store (`queue`, database
version 2; [`web/src/offline/queue.ts`](../../web/src/offline/queue.ts)). A second scan of a
queued ISBN says it is already waiting. Add a book shows "Waiting to look up (N)", which opens
the list. Signed in and online, they are looked up one by one by `POST /api/lookup` ([`queueStore.ts`](../../web/src/offline/queueStore.ts)),
so the server's per-source queues pace them. No answer, a 401, a 429 or a 500 or more stops the run and the scan waits;
another refusal fails it. A run starts when Add a book opens or the page comes back to the front, after a sign-in and on
`online`, never on a timer or in the background. An answer waits in the list, in memory
only, until the owner opens it: it becomes the usual found / owned / wishlisted sheet, on the
shelf it was queued with. Opening compares it with the book list the app has now, and with the
phone's copy without a network; a list older than the answer only adds to it. Nothing found, or a
lookup the server refused, opens the by-hand form with the ISBN filled. Nothing is saved without a
confirm. A scan leaves the queue only when a book with its ISBN is saved on the add page, or the
owner discards it (the sheet's discard or "Remove" in the list), so abandoning the sheet any other
way loses nothing.

The owner is the id of the person who scanned it. The others on the device neither see nor send it, and it waits for its
owner when the server ended the session. A sign-out clears the scans of the one who signed out. A scan without an owner,
from before 2026-12-23, goes to the first person who opens the app.

A checked model tries the scans in every order of their steps, with two tabs and lost answers
([verify-scan-queue](../../.claude/skills/verify-scan-queue/SKILL.md), 2026-12-22). No waiting scan is lost, and tasks
43 to 46 and 49 closed what it found. "Look it up later" looks and stores in one transaction. A finished scan leaves
the store before the list, "Saved" comes after that, and "Review" asks the store first. One the browser can't delete
stays on the list and is looked up again. Since 2026-12-23 the model has two people, and holds that a scan is seen and
sent by its owner only.
