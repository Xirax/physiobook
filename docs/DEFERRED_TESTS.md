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

---

## E5.4 — Admin dashboard UI → owed by **E7.3**

**Why deferred:** 7.1 paid the dashboard journeys (`e2e/tests/admin.spec.ts`:
book time off, the overlap error, remove time off, hard-cancel). What is left
needs 7.3's Mailpit assertions.

**What this costs:** the backend's own tests prove the cancellation job sends
its mail, and 7.1 proves the click reaches the backend, but nothing yet shows
the email a patient receives after a hard-cancel from the dashboard.

### Cases still owed

- [ ] **Hard-cancel email:** after the admin cancels a patient's appointment from
      the list, the cancellation email reaches that patient in Mailpit.

### Already covered — do not rewrite

| Behaviour                                                    | Where                                                                                    |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| List, range/status filters, invalid range fetches nothing    | `frontend/src/routes/admin/AdminHome.test.tsx`                                           |
| Hard-cancel: confirm, keep, 409 explained, lists refetched   | `frontend/src/routes/admin/AdminHome.test.tsx`, `appointments-api.test.tsx`              |
| Workload: day/ISO-week ranges, legend, table view, refetches | `frontend/src/features/dashboard/Workload*.test.tsx`, `workload-*.test.ts*`              |
| Time-off form: practice clock → UTC, DST gap, inline errors  | `frontend/src/features/dashboard/time-off-form.test.ts`, `src/lib/practice-time.test.ts` |
| Time-off 409 conflicts listed; remove; refusals explained    | `frontend/src/routes/admin/AdminHome.test.tsx`, `TimeOffList.test.tsx`                   |
| Extended error bodies survive the api-client                 | `frontend/src/lib/api-client.test.ts`                                                    |
| `GET /time-off` contents, ordering, scope; 403/401           | `backend/src/modules/availability/time-off*.test.ts`                                     |
| Time off, overlap error, remove, hard-cancel, end to end     | `e2e/tests/admin.spec.ts` (7.1)                                                          |
