# User flows

The four flows Shelfmark exists for, in the words on the screen, drawn with `/statechart`: TLC walked every order of
steps in each. What happens when two of these steps overlap, in one tab or in two, is in the [verify-scan-queue
skill](../.claude/skills/verify-scan-queue/SKILL.md). The parts behind the screen are in
[architecture.md](architecture.md).

A red state is a mistake in the app, and the text under the chart names the task that closes the path to it.

## Scan a book and add it

```mermaid
stateDiagram-v2
  s0: Add a book, with the camera on
  s1: Looking it up in Open Library…
  s2: The lookup didn't work
  s3: The form to fill in by hand
  s4: The book, and a shelf to pick
  s5: Already in your library
  s6: Saving…
  s7: Not saved
  s8: Saved, ready for the next one
  s9: Saved, and twice in your library
  [*] --> s0
  s0 --> s1: you tap Scan the barcode, and it reads an ISBN
  s1 --> s2: the server refuses the lookup
  s1 --> s3: no catalog knows it
  s1 --> s4: a catalog has it
  s1 --> s5: you have it already
  s2 --> s1: you press Try again
  s2 --> s3: you press Add by hand
  s3 --> s0: you press Discard this scan
  s3 --> s6: you press Save and scan the next one
  s4 --> s0: you press Not this book
  s4 --> s3: you press Edit details
  s4 --> s6: you press Save and scan the next one
  s5 --> s0: you press Scan the next one
  s5 --> s4: you press Add another copy
  s3 --> s1: you press Look up again [a catalog didn't answer]
  s6 --> s7: no answer comes
  s6 --> s8: the server has it
  s7 --> s6: you save again
  s6 --> s9: the server has it [and had it before]
  classDef breaks fill:#ffecee,stroke:#e72e3b,stroke-width:2.5px,color:#cd2834
  class s9 breaks
```

"Not saved" means that no answer came. The server can have the book all the same, and then the second save adds it
again: [task 43](../corpus/briefs/todo/43-a-second-copy-is-saved-only-when-you-ask-for-one.md). A lookup that is
refused says nothing about the books you have, so "Add by hand" can also add one twice.

Left out: typing the ISBN or adding a book by hand from the start, a barcode that isn't an ISBN, "Add to wishlist",
"Cancel" during the lookup, a save the server refuses (the sheet says why, and you change what is wrong), and the
cover, which is fetched after the save and can fail by itself.

Read from `e7a35e7` (2026-12-22).

## Scan in a shop without a network, look up later

```mermaid
stateDiagram-v2
  s0: Not in your library, says the phone
  s1: Couldn't keep it on this device
  s2: Waiting to look up (1)
  s3: Ready to confirm (1)
  s4: On the list, The lookup didn't work
  s5: Off the list, nothing saved
  s6: The form to fill in by hand
  s7: The book, on the shelf you picked
  s8: Already in your library
  s9: Saved, and off the list
  s10: Saved, and still on the list
  [*] --> s0
  s0 --> s1: you press Look it up later, and the phone can't store it
  s0 --> s2: you pick a shelf and press Look it up later
  s1 --> s2: you press it again
  s2 --> s3: you are online, and a lookup answers
  s2 --> s4: you are online, and the server refuses the lookup
  s2 --> s5: you press Remove
  s3 --> s6: you press Review [no match]
  s3 --> s7: you press Review [a catalog has it]
  s3 --> s8: you press Review [you have it]
  s4 --> s2: you open the app again, or the network comes back
  s4 --> s5: you press Remove
  s4 --> s6: you press Add by hand
  s6 --> s5: you press Discard this scan
  s6 --> s9: you save it
  s6 --> s7: you press Look up again, and a catalog has it now
  s7 --> s5: you press Not this book
  s7 --> s9: you save it
  s8 --> s5: you press Scan the next one
  s7 --> s10: you save it [after Look up again]
  classDef breaks fill:#ffecee,stroke:#e72e3b,stroke-width:2.5px,color:#cd2834
  class s10 breaks
```

The list outlives a closed app and a restart of the phone. Nothing is saved until you confirm it. After "Look up
again" the scan stays on the list although its book is saved. [Task
44](../corpus/briefs/todo/44-look-up-again-ends-the-scan-it-came-from.md) closes that path.

Left out: more than one scan (they are looked up one after the other), a book the phone's copy has (the last chart), a
book that waits already, "Edit details", a save that fails (the scan stays on the list), and signing out, which clears
the list.

Read from `e7a35e7` (2026-12-22).

## From the wishlist to bought

```mermaid
stateDiagram-v2
  s0: On your wishlist
  s1: The form to fill in by hand
  s2: The offline answer says On your wishlist
  s3: The book's page
  s4: The scan says On your wishlist
  s5: On your shelf, and still on your wishlist
  s6: Where does it go?
  s7: Saving…
  s8: Not saved, still on your wishlist or moved already
  s9: On the shelf you picked, off the wishlist
  [*] --> s0
  s0 --> s1: you scan it, the lookup is refused, and you press Add by hand
  s0 --> s2: you scan it without a network
  s0 --> s3: you open it on the Wishlist page
  s0 --> s4: you scan it
  s1 --> s5: you save it as a new book
  s2 --> s0: you press Scan the next one
  s2 --> s4: you press Try again online, and there is a network
  s3 --> s6: you press I bought it
  s4 --> s0: you press Scan the next one
  s4 --> s7: you pick a shelf and press I bought it
  s6 --> s3: you press Cancel
  s6 --> s7: you pick a shelf and press I bought it
  s7 --> s8: no answer comes
  s7 --> s9: the server has moved it
  s8 --> s7: you press I bought it again, which is safe
  classDef breaks fill:#ffecee,stroke:#e72e3b,stroke-width:2.5px,color:#cd2834
  class s5 breaks
```

"I bought it" moves the wish: it is the same book, now on a shelf and with today as the day you got it. When the
server can't look the book up and you add it by hand, you get a new book and the wish stays. After [task
43](../corpus/briefs/todo/43-a-second-copy-is-saved-only-when-you-ask-for-one.md) the page finds the wish and offers
"I bought it" instead.

Left out: adding a wish, "Open the book" on the scan's sheet, and a wish that was deleted in another tab, which
answers "There is no such book."

Read from `e7a35e7` (2026-12-22).

## "Do I have this one?" without a network

```mermaid
stateDiagram-v2
  s0: The app is closed
  s1: Add a book, opened before the network went
  s2: Looking it up in Open Library…
  s3: Shelfmark can't be reached
  s4: This device has no copy of your library yet
  s5: Not in your library
  s6: Already on Living room · A2, or On your wishlist
  s7: Online, and the server answers
  s8: Waiting to look up (1)
  [*] --> s0
  [*] --> s1
  s0 --> s3: you open it without a network
  s1 --> s2: you scan the book
  s2 --> s4: no answer, and the library was never loaded here
  s3 --> s7: the network is back, and you press Try again
  s2 --> s5: no answer, and the phone's copy doesn't have it
  s2 --> s6: no answer, but the phone's copy has it
  s4 --> s7: you press Try again, and there is a network
  s4 --> s8: you press Look it up later
  s5 --> s1: you press Scan the next one
  s5 --> s7: you press Try again online, and there is a network
  s5 --> s8: you press Look it up later
  s6 --> s1: you press Scan the next one
  s6 --> s7: you press Try again online, and there is a network
```

The phone's answer comes from a copy of your library, and says from which day it is. The copy is made each time your
books load, and signing out clears it. It works only while the app is open: opened without a network, Shelfmark can't
check who you are, so it shows neither the camera nor the list of waiting scans.

Left out: a book without an ISBN, which isn't in the copy, a book added on another device since that day, and a server
that answers with an error, which counts as a failed lookup and not as offline.

Read from `e7a35e7` (2026-12-22).
