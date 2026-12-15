# Deferred tests — the standing debt ledger

A ticket's acceptance criteria may be met while some of its **named test cases**
are not yet written. That is allowed only when the reason is a missing harness
rather than a missing decision, and only when it is recorded here.

**Rules:**

- A story that defers a test case adds it here in the same PR. "We'll get to it"
  with no entry is how a test case disappears.
- Each entry names the ticket that deferred it, the ticket expected to pay it,
  and the exact cases — written as a checklist someone can work from without
  re-reading the original ticket.
- Each entry also records **what _is_ covered**, so the paying ticket does not
  rewrite coverage that already exists at another level.
- The paying ticket ticks the boxes and deletes the entry. An entry that
  outlives its ticket is a bug in this file.
