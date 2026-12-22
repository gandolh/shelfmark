------------------------------- MODULE Queue -------------------------------
(***************************************************************************)
(* One book in someone's hand, scanned in one tab or in two. A scan made   *)
(* without a network waits in the browser's database (the store) until it  *)
(* is looked up and its book is saved. Every scan, lookup and save here is *)
(* of the same ISBN.                                                       *)
(***************************************************************************)
EXTENDS Integers, FiniteSets, TLC

CONSTANTS
  Tabs,       \* the tabs, or the installed app and a tab: they share one store
  MaxScans,   \* how many scans can be kept for later
  MaxSaves,   \* how often someone presses Save, in all tabs together
  MaxTrouble, \* how often something goes wrong: an answer is lost, a removal fails, a page is closed
  Happens,    \* what else can happen in this run:
              \*   "direct"         the book is scanned with a network, too. Without it every scan is made offline
              \*   "again"          "Look up again" is pressed in the by-hand form, or "Try again online" on the offline answer
              \*   "asks"           "Add another copy" is pressed, once
              \*   "leaves"         the sheet is left by another tab of the page, or by another page
              \*   "twice"          "Look it up later" is pressed twice
              \*   "refused"        the server refuses a lookup
              \*   "no answer"      a save gets no answer
              \*   "removal fails"  the browser's database refuses to delete a scan
              \*   "closed"         a page is closed while something of it is under way
              \*   "opened again"   a page is closed with nothing under way, or the phone starts again
  Copies,     \* what POST /api/books does when the book is there already:
              \*   "adds another"      always a new book
              \*   "knows a repeat"    each save has a name, and a repeat gets the book it made
              \*   "asks for a word"   it refuses, unless the person pressed "Add another copy"
              \*   "compares"          the page sends how many copies it showed, and more than that is refused (the code today)
  NoAnswer,   \* what the page says when a save gets no answer:
              \*   "not saved"
              \*   "not sure"       (the code today)
  Checks,     \* how queueScan knows that the book is waiting already:
              \*   "its list"       it looks in the tab's memory, then stores the scan
              \*   "the store"      it looks and stores in one transaction (the code today)
  Takes,      \* how takeScan ends a scan:
              \*   "list first"     off the list, then out of the store, whatever comes of it
              \*   "store first"    out of the store, then off the list. A failure leaves it on the list (the code today)
              \*   "before saving"  the same as today, but before the book is saved
  SaveEnds,   \* the scans that end with a saved book:
              \*   "its scan"               the one its sheet was opened from
              \*   "the tab's list"         that one, and every scan of the book on the tab's list
              \*   "every scan"             that one, and every scan of the book on the list or in the store (the code today)
  LookAgain,  \* what "Look up again" does with the scan the form came from:
              \*   "forgets it"
              \*   "keeps it"               the scan ends with the book. Leaving before the answer ends nothing (the code today)
              \*   "keeps it all the way"   the same, and leaving before the answer ends it
  Opens       \* what "Review" and "Add by hand" open:
              \*   "its list"       what the tab has in memory
              \*   "the store"      the scan, if it is still in the store (the code today)

Scans == 1..MaxScans
Saves == 1..MaxSaves
NotYet == -2
Refused == -1
NoAnswers == [s \in Scans |-> NotYet]
NoSheet == [step |-> "none", scan |-> 0, from |-> 0, copies |-> 0, asked |-> FALSE, says |-> "", save |-> 0]
NoSave == [stage |-> "none", tab |-> 0, scan |-> 0, from |-> 0, copies |-> 0, asked |-> FALSE, made |-> FALSE]

VARIABLES
  store,     \* the scans in the browser's database
  kept,      \* how many scans were ever stored: the last one's id
  books,     \* how many copies of the book the server has
  open,      \* [Tabs -> TRUE while the page is open]
  list,      \* [Tabs -> the scans on the tab's list: entries]
  answer,    \* [Tabs -> [scan -> NotYet, Refused, or how many copies the server had]]
  adding,    \* [Tabs -> how many scans are on their way into the store]
  removing,  \* [Tabs -> the scans on their way out of it]
  sheet,     \* [Tabs -> the sheet: its step, state.queued (scan), the scan it began with (from), the copies it showed]
  save,      \* [Saves -> a POST /api/books, and the tab that waits for its answer (0: nobody)]
  trouble,   \* how often something went wrong
  wanted,    \* how many copies the person wants: one, and one more for each "Add another copy"
  settled,   \* the scans whose book was saved, and the scans the person removed on purpose
  done,      \* the scans a page called done: it took them off its list, or said "Saved" and left them where they were
  offered    \* TRUE once a scan that was done is opened again

vars == <<store, kept, books, open, list, answer, adding, removing, sheet, save, trouble, wanted, settled, done,
          offered>>

Init ==
  /\ store = {}
  /\ kept = 0
  /\ books = 0
  /\ open = [t \in Tabs |-> FALSE]
  /\ list = [t \in Tabs |-> {}]
  /\ answer = [t \in Tabs |-> NoAnswers]
  /\ adding = [t \in Tabs |-> 0]
  /\ removing = [t \in Tabs |-> {}]
  /\ sheet = [t \in Tabs |-> NoSheet]
  /\ save = [i \in Saves |-> NoSave]
  /\ trouble = 0
  /\ wanted = 1
  /\ settled = {}
  /\ done = {}
  /\ offered = FALSE

Saving(t) == sheet[t].says = "saving"

(* What is left of a save when nobody waits for it and it can't arrive any more. *)
Over(old) ==
  [(IF Copies = "knows a repeat" THEN old ELSE NoSave) EXCEPT !.stage = "ended", !.tab = 0, !.made = old.made]
GivenUp(old) == IF old.stage = "sent" THEN [old EXCEPT !.tab = 0] ELSE Over(old)

(* queueStore.ts, startScanQueue and load: the page opens and reads the store once. *)
Load(t) ==
  /\ ~open[t]
  /\ open' = [open EXCEPT ![t] = TRUE]
  /\ list' = [list EXCEPT ![t] = store]
  /\ UNCHANGED <<store, kept, books, answer, adding, removing, sheet, save, trouble, wanted, settled, done,
                 offered>>

(* AddBookPage.tsx, "scanned" and "submit-isbn": the sheet says "Looking it up". *)
Scan(t) ==
  /\ open[t]
  /\ sheet[t].step = "none"
  /\ sheet' = [sheet EXCEPT ![t] = [NoSheet EXCEPT !.step = "looking"]]
  /\ UNCHANGED <<store, kept, books, open, list, answer, adding, removing, save, trouble, wanted, settled, done,
                 offered>>

(* flow.ts, answered: the server's copies decide between "Already in your library" and a book to save. *)
Shown(t, copies) == [sheet EXCEPT ![t].step = IF copies > 0 THEN "owned" ELSE "found", ![t].copies = copies]

HasNetwork(t) == "direct" \in Happens \/ sheet[t].from # 0

(* AddBookPage.tsx, the lookup is answered: POST /api/lookup counts the copies when it is asked. *)
LookedUp(t) ==
  /\ sheet[t].step = "looking"
  /\ HasNetwork(t)
  /\ sheet' = Shown(t, books)
  /\ UNCHANGED <<store, kept, books, open, list, answer, adding, removing, save, trouble, wanted, settled, done,
                 offered>>

(* The same, refused: "The lookup didn't work", and "Add by hand" opens the form. No word about copies. *)
LookupRefused(t) ==
  /\ "refused" \in Happens
  /\ sheet[t].step = "looking"
  /\ HasNetwork(t)
  /\ sheet' = Shown(t, 0)
  /\ UNCHANGED <<store, kept, books, open, list, answer, adding, removing, save, trouble, wanted, settled, done,
                 offered>>

(* The same, without a network: the answer of the offline copy, or "Shelfmark can't be reached". *)
LookupOffline(t) ==
  /\ sheet[t].step = "looking"
  /\ sheet' = [sheet EXCEPT ![t].step = "offline"]
  /\ UNCHANGED <<store, kept, books, open, list, answer, adding, removing, save, trouble, wanted, settled, done,
                 offered>>

(* queueStore.ts, queueScan up to addScan: "Look it up later". The button is there while the book isn't on the list. *)
QueueScan(t) ==
  /\ sheet[t].step = "offline"
  /\ list[t] = {}
  /\ adding[t] < IF "twice" \in Happens THEN 2 ELSE 1
  /\ kept + adding[t] < MaxScans
  /\ adding' = [adding EXCEPT ![t] = @ + 1]
  /\ UNCHANGED <<store, kept, books, open, list, answer, removing, sheet, save, trouble, wanted, settled, done,
                 offered>>

(* queue.ts, addScan: one transaction. Then the scan, new or found, is on the list, and the sheet closes.  *)
AddScan(t) ==
  LET new == kept + 1
      waits == Checks = "the store" /\ store # {} IN
  /\ adding[t] > 0
  /\ kept < MaxScans
  /\ adding' = [adding EXCEPT ![t] = @ - 1]
  /\ kept' = IF waits THEN kept ELSE new
  /\ store' = IF waits THEN store ELSE store \cup {new}
  /\ list' = [list EXCEPT ![t] = IF waits THEN store ELSE @ \cup {new}]
  /\ sheet' = [sheet EXCEPT ![t] = IF @.step = "offline" THEN NoSheet ELSE @]
  /\ UNCHANGED <<books, open, answer, removing, save, trouble, wanted, settled, done, offered>>

(* queueStore.ts, drain: a waiting scan is looked up, and its answer stays in the tab's memory. *)
Drain(t, s) ==
  /\ open[t]
  /\ s \in list[t] \ removing[t]
  /\ answer[t][s] = NotYet
  /\ \/ answer' = [answer EXCEPT ![t][s] = books]
     \/ "refused" \in Happens /\ answer' = [answer EXCEPT ![t][s] = Refused]
  /\ UNCHANGED <<store, kept, books, open, list, adding, removing, sheet, save, trouble, wanted, settled, done,
                 offered>>

(* The same, refused for now: signed out, too many requests or a server error. The run stops and the scan still    *)
(* waits, so it can be looked up later and nothing changes.                                                        *)
DrainPutOff(t, s) ==
  /\ "refused" \in Happens
  /\ open[t]
  /\ s \in list[t] \ removing[t]
  /\ answer[t][s] = NotYet
  /\ UNCHANGED vars

(* AddBookPage.tsx, openQueued: "Review", or "Add by hand" after a refused lookup. flow.ts, lookupNow, compares the    *)
(* answer with the tab's book list, which can be from any moment: it shows 0 to books copies. Without a network the   *)
(* phone's copy can know the book when both of them don't, and then the offline answer opens.                         *)
OpenQueued(t, s) ==
  \E listed \in 0..books, phone \in BOOLEAN :
  LET answered == IF answer[t][s] = Refused THEN 0 ELSE answer[t][s]
      copies == IF listed > answered THEN listed ELSE answered
      step == IF phone THEN "offline" ELSE IF copies > 0 THEN "owned" ELSE "found" IN
  /\ phone => copies = 0 /\ books > 0
  /\ sheet[t].step = "none"
  /\ s \in list[t]
  /\ answer[t][s] # NotYet
  /\ IF Opens = "the store" /\ s \notin store
     THEN /\ list' = [list EXCEPT ![t] = @ \ {s}]
          /\ answer' = [answer EXCEPT ![t][s] = NotYet]
          /\ UNCHANGED <<sheet, offered>>
     ELSE /\ sheet' = [sheet EXCEPT ![t] = [NoSheet EXCEPT !.step = step, !.scan = s, !.from = s, !.copies = copies]]
          /\ offered' = (offered \/ s \in done)
          /\ UNCHANGED <<list, answer>>
  /\ UNCHANGED <<store, kept, books, open, adding, removing, save, trouble, wanted, settled, done>>

(* queueStore.ts, takeScan, of every scan in "ended". *)
Ends(s) == IF s = 0 THEN {} ELSE {s}
TakeScans(t, ended) ==
  /\ removing' = [removing EXCEPT ![t] = @ \cup ended]
  /\ IF Takes = "store first"
     THEN UNCHANGED <<list, answer>>
     ELSE /\ list' = [list EXCEPT ![t] = @ \ ended]
          /\ answer' = [answer EXCEPT ![t] = [i \in Scans |-> IF i \in ended THEN NotYet ELSE @[i]]]
TakenAtOnce(ended) == IF Takes = "store first" THEN {} ELSE ended

(* queueStore.ts, takeScansOf: which scans end with the book that a sheet of scan s saved. *)
EndedByASave(t, s) ==
  CASE SaveEnds = "its scan" -> Ends(s)
    [] SaveEnds = "the tab's list" -> Ends(s) \cup list[t]
    [] SaveEnds = "every scan" -> Ends(s) \cup list[t] \cup store

(* "Remove", beside a scan that waits or was refused. *)
RemoveQueued(t, s) ==
  /\ sheet[t].step = "none"
  /\ s \in list[t] \ removing[t]
  /\ answer[t][s] \in {NotYet, Refused}
  /\ TakeScans(t, {s})
  /\ settled' = settled \cup {s}
  /\ done' = done \cup TakenAtOnce({s})
  /\ UNCHANGED <<store, kept, books, open, adding, sheet, save, trouble, wanted, offered>>

(* queue.ts, removeScan: one transaction. *)
RemoveScan(t, s) ==
  /\ s \in removing[t]
  /\ store' = store \ {s}
  /\ removing' = [removing EXCEPT ![t] = @ \ {s}]
  /\ list' = [list EXCEPT ![t] = @ \ {s}]
  /\ answer' = [answer EXCEPT ![t][s] = NotYet]
  /\ done' = done \cup {s}
  /\ UNCHANGED <<kept, books, open, adding, sheet, save, trouble, wanted, settled, offered>>

(* removeScan answers false. With "store first" the scan stays on the list and is looked up again. Before, the     *)
(* failure was dropped.                                                                                            *)
RemovalFails(t, s) ==
  /\ "removal fails" \in Happens
  /\ trouble < MaxTrouble
  /\ s \in removing[t]
  /\ trouble' = trouble + 1
  /\ removing' = [removing EXCEPT ![t] = @ \ {s}]
  /\ answer' = [answer EXCEPT ![t][s] = NotYet]
  /\ UNCHANGED <<store, kept, books, open, list, adding, sheet, save, wanted, settled, done, offered>>

(* AddBookPage.tsx, on.retry: "Look up again" in the by-hand form, "Try again online" on the offline answer.        *)
(* flowReducer keeps state.queued.                                                                                   *)
LookUpAgain(t) ==
  /\ "again" \in Happens
  /\ sheet[t].step \in {"found", "offline"}
  /\ ~Saving(t)
  /\ sheet' = [sheet EXCEPT ![t].step = "looking", ![t].says = "", ![t].save = 0, ![t].copies = 0,
                            ![t].scan = IF LookAgain = "forgets it" THEN 0 ELSE @]
  /\ UNCHANGED <<store, kept, books, open, list, answer, adding, removing, save, trouble, wanted, settled, done,
                 offered>>

(* AddBookPage.tsx, on.discard: "Not this book", "Discard this scan" and "Scan the next one". While the book is      *)
(* looked up, and on the offline answer, the same button only leaves.                                                *)
Discard(t) ==
  LET answered == sheet[t].step \in {"found", "owned"}
      ends == IF answered \/ LookAgain # "keeps it" THEN Ends(sheet[t].scan) ELSE {} IN
  /\ sheet[t].step # "none"
  /\ ~Saving(t)
  /\ TakeScans(t, ends)
  /\ settled' = IF answered THEN settled \cup ends ELSE settled
  /\ done' = done \cup TakenAtOnce(ends)
  /\ sheet' = [sheet EXCEPT ![t] = NoSheet]
  /\ UNCHANGED <<store, kept, books, open, adding, save, trouble, wanted, offered>>

(* Another tab of the page, or another page. A save that is on its way goes on. *)
Leave(t) ==
  /\ "leaves" \in Happens
  /\ sheet[t].step # "none"
  /\ sheet' = [sheet EXCEPT ![t] = NoSheet]
  /\ UNCHANGED <<store, kept, books, open, list, answer, adding, removing, save, trouble, wanted, settled, done,
                 offered>>

(* AddBookPage.tsx, on.anotherCopy. *)
AnotherCopy(t) ==
  /\ "asks" \in Happens
  /\ wanted = 1
  /\ sheet[t].step = "owned"
  /\ wanted' = wanted + 1
  /\ sheet' = [sheet EXCEPT ![t].step = "found", ![t].asked = TRUE]
  /\ UNCHANGED <<store, kept, books, open, list, answer, adding, removing, save, trouble, settled, done,
                 offered>>

(* AddBookPage.tsx, save up to its first await. *)
Save(t) ==
  \E i \in Saves :
    /\ save[i].stage = "none"
    /\ \A j \in 1..(i - 1) : save[j].stage # "none"
    /\ sheet[t].step = "found"
    /\ ~Saving(t)
    /\ save' = [save EXCEPT ![i] = [stage |-> "sent", tab |-> t, scan |-> sheet[t].scan, from |-> sheet[t].from,
                                    copies |-> sheet[t].copies, asked |-> sheet[t].asked, made |-> FALSE]]
    /\ sheet' = [sheet EXCEPT ![t].says = "saving", ![t].save = i]
    /\ IF Takes = "before saving"
       THEN TakeScans(t, Ends(sheet[t].scan)) /\ done' = done \cup Ends(sheet[t].scan)
       ELSE UNCHANGED <<list, answer, removing, done>>
    /\ UNCHANGED <<store, kept, books, open, adding, trouble, wanted, settled, offered>>

(* Two saves have one name when they are of one scan. All the sheets of a scan with a network share a name here,     *)
(* which makes "knows a repeat" look better than it is.                                                              *)
Repeats(i) ==
  \E j \in Saves \ {i} :
    /\ save[j].made
    /\ save[j].from = save[i].from
    /\ save[j].asked = save[i].asked

Refuses(i) ==
  \/ Copies = "asks for a word" /\ books > 0 /\ ~save[i].asked
  \/ Copies = "compares" /\ books > save[i].copies

(* server/src/features/books/store.ts, create: one transaction. A save can arrive after the page gave it up. *)
CreateBook(i) ==
  LET repeat == Copies = "knows a repeat" /\ Repeats(i)
      answered == [save[i] EXCEPT !.stage = IF Refuses(i) THEN "refused" ELSE "added", !.made = ~Refuses(i)] IN
  /\ save[i].stage = "sent"
  /\ save' = [save EXCEPT ![i] = IF @.tab = 0 THEN Over(answered) ELSE answered]
  /\ books' = IF repeat \/ Refuses(i) THEN books ELSE books + 1
  /\ settled' = IF Refuses(i) THEN settled ELSE settled \cup Ends(save[i].from)
  /\ UNCHANGED <<store, kept, open, list, answer, adding, removing, sheet, trouble, wanted, done, offered>>

Shows(t, i) == sheet[t].says = "saving" /\ sheet[t].save = i

(* AddBookPage.tsx, save after createBook: takeScansOf, then "Saved". The code says it once the removals have        *)
(* answered; here the sheet closes at once, which allows more orders than the code has. "Saved" is said of the book,  *)
(* so a scan of it that no removal goes for counts as done, too.                                                     *)
Saved(i) ==
  LET t == save[i].tab
      ended == EndedByASave(t, save[i].scan) IN
  /\ save[i].stage = "added"
  /\ TakeScans(t, ended)
  /\ done' = done \cup TakenAtOnce(ended) \cup (store \ ended)
  /\ settled' = settled \cup ended
  /\ save' = [save EXCEPT ![i] = Over(@)]
  /\ sheet' = [sheet EXCEPT ![t] = IF Shows(t, i) THEN NoSheet ELSE @]
  /\ UNCHANGED <<store, kept, books, open, adding, trouble, wanted, offered>>

(* AddBookPage.tsx, save's catch on "conflict": a fresh book list makes the sheet "Already in your library". *)
AlreadyThere(i) ==
  LET t == save[i].tab IN
  /\ save[i].stage = "refused"
  /\ save' = [save EXCEPT ![i] = Over(@)]
  /\ sheet' = [sheet EXCEPT ![t] = IF Shows(t, i)
                                   THEN [@ EXCEPT !.step = "owned", !.copies = books, !.asked = FALSE,
                                                  !.says = "", !.save = 0]
                                   ELSE @]
  /\ UNCHANGED <<store, kept, books, open, list, answer, adding, removing, trouble, wanted, settled, done,
                 offered>>

(* AddBookPage.tsx, save's catch with no answer: the server may have the book, or get it later. *)
SaveFailed(i) ==
  LET t == save[i].tab IN
  /\ "no answer" \in Happens
  /\ trouble < MaxTrouble
  /\ save[i].stage \in {"sent", "added", "refused"}
  /\ t # 0
  /\ trouble' = trouble + 1
  /\ save' = [save EXCEPT ![i] = GivenUp(@)]
  /\ sheet' = [sheet EXCEPT ![t].says = IF Shows(t, i) THEN NoAnswer ELSE @]
  /\ UNCHANGED <<store, kept, books, open, list, answer, adding, removing, wanted, settled, done, offered>>

(* The page is closed: its memory is gone, and so is every transaction and answer it waited for. *)
Close(t) ==
  /\ open[t]
  /\ \/ /\ "closed" \in Happens
        /\ trouble < MaxTrouble
        /\ trouble' = trouble + 1
     \/ /\ "opened again" \in Happens
        /\ adding[t] = 0 /\ removing[t] = {} /\ \A i \in Saves : save[i].tab # t \/ save[i].stage = "ended"
        /\ UNCHANGED trouble
  /\ open' = [open EXCEPT ![t] = FALSE]
  /\ list' = [list EXCEPT ![t] = {}]
  /\ answer' = [answer EXCEPT ![t] = NoAnswers]
  /\ adding' = [adding EXCEPT ![t] = 0]
  /\ removing' = [removing EXCEPT ![t] = {}]
  /\ sheet' = [sheet EXCEPT ![t] = NoSheet]
  /\ save' = [i \in Saves |-> IF save[i].tab = t THEN GivenUp(save[i]) ELSE save[i]]
  /\ UNCHANGED <<store, kept, books, wanted, settled, done, offered>>

Next ==
  \/ \E t \in Tabs : Load(t)
  \/ \E t \in Tabs : Scan(t)
  \/ \E t \in Tabs : LookedUp(t)
  \/ \E t \in Tabs : LookupRefused(t)
  \/ \E t \in Tabs : LookupOffline(t)
  \/ \E t \in Tabs : QueueScan(t)
  \/ \E t \in Tabs : AddScan(t)
  \/ \E t \in Tabs, s \in Scans : Drain(t, s)
  \/ \E t \in Tabs, s \in Scans : DrainPutOff(t, s)
  \/ \E t \in Tabs, s \in Scans : OpenQueued(t, s)
  \/ \E t \in Tabs, s \in Scans : RemoveQueued(t, s)
  \/ \E t \in Tabs, s \in Scans : RemoveScan(t, s)
  \/ \E t \in Tabs, s \in Scans : RemovalFails(t, s)
  \/ \E t \in Tabs : LookUpAgain(t)
  \/ \E t \in Tabs : Discard(t)
  \/ \E t \in Tabs : Leave(t)
  \/ \E t \in Tabs : AnotherCopy(t)
  \/ \E t \in Tabs : Save(t)
  \/ \E i \in Saves : CreateBook(i)
  \/ \E i \in Saves : Saved(i)
  \/ \E i \in Saves : AlreadyThere(i)
  \/ \E i \in Saves : SaveFailed(i)
  \/ \E t \in Tabs : Close(t)

Spec == Init /\ [][Next]_vars

TabsAreAlike == Permutations(Tabs)

(* A scan that was kept is in the store until its book is saved or the person removes it, whatever happens to the    *)
(* page.                                                                                                             *)
NoScanIsLost == \A s \in 1..kept : s \in store \cup settled

(* A scan the page called done is never offered again. *)
ADoneScanStaysDone == ~offered

(* The library has no more copies than the person asked for. *)
NoCopyNobodyAskedFor == books <= wanted

(* A book waits once: "already waiting to be looked up" is said to a second scan of it. *)
ABookWaitsOnce == Cardinality(store) <= 1

(* When the page says "Not saved", the server doesn't have the book. *)
WhatThePageSaysIsTrue == \A t \in Tabs : sheet[t].says = "not saved" => ~save[sheet[t].save].made
=============================================================================
