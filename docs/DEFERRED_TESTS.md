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

## E2.4 — Admin availability UI → owed by **E7.2**

**Why deferred:** `e2e/` was a placeholder until 7.1 stood Playwright up. 7.1
left these cases to 7.2 (agreed when 7.1 was planned): they edit the schedule
the e2e seed (`pnpm db:seed:e2e`) gives every other spec, so the spec that pays
them must put the seeded hours and timezone back when it finishes.

**What this costs:** the RTL suite stubs the api-client, so it proves the screen
reacts to what `/slots` answers, but not that the real slot grid answers with
the new hours and timezone after a real save. That seam — PUT, then the 2.3 grid
recomputing over real Postgres — is untested end to end until 7.2.

### Cases still owed

- [ ] Admin edits the business hours, saves → the slot preview shows the slots
      those hours open.
- [ ] Admin changes the timezone, saves → the slot preview shows the slots in
      the new timezone (same wall-clock hours, shifted UTC instants).
- [ ] The **booking list** half of the ticket's case: after the save, the
      patient's slot picker (`/book`, landed in 3.5) offers the new slots.

### Already covered — do not rewrite

| Behaviour                                                       | Where                                                                   |
| --------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Add/remove windows, close<=open and overlap inline errors       | `frontend/src/features/availability/BusinessHoursEditor.test.tsx`       |
| Row mapping of the shared schema's issues, split-shift defaults | `frontend/src/features/availability/weekly-windows.test.ts`             |
| Invalid timezone and out-of-range hours rejected inline         | `frontend/src/features/availability/PracticeSettingsForm.test.tsx`      |
| Preview range and labels in the practice timezone, across DST   | `frontend/src/features/availability/slot-preview.test.ts`               |
| Saves invalidate the slot preview                               | `frontend/src/features/availability/availability-api.test.tsx`          |
| Preview follows a saved week and timezone; admin-only; guard    | `frontend/src/routes/admin/AdminAvailability.test.tsx`                  |
| The slot grid itself (hours, blocks, DST, horizon)              | `backend/src/modules/availability/slot-grid*.test.ts`, `slots*.test.ts` |

---

## E3.5 — Booking UI (slot picker) → owed by **E7.2**

**Why deferred:** `e2e/` was a placeholder until 7.1 stood Playwright up, and
7.2 (two-user race) owns the race. Agreed when 3.5 was planned. 7.1 paid the
book-end-to-end case (`e2e/tests/booking.spec.ts`, `journey.spec.ts`), which
also proves the `/appointments` proxy entry.

**What this costs:** the RTL suite stubs the api-client, so it proves the page
reacts correctly to a 201, a 409 and a 422, but not that a click reaches the
real backend. That seam is exactly where 3.5 found a bug no unit test could
see: `/appointments` was in neither proxy list, so a booking would have died at
the dev server.

### Cases still owed

- [ ] **7.2 — two-tab race:** two patients poised on the same slot confirm
      together → one sees "Booked", the other sees "Someone else has just booked
      that slot" and the slot leaves their picker; exactly one active
      appointment in Postgres.

### Already covered — do not rewrite

| Behaviour                                                  | Where                                                         |
| ---------------------------------------------------------- | ------------------------------------------------------------- |
| Slots per practice-tz day, taken slot absent, week limits  | `frontend/src/features/booking/SlotPicker.test.tsx`           |
| Confirm dialog: description, focus, Escape, Tab trap, lock | `frontend/src/features/booking/ConfirmBookingDialog.test.tsx` |
| Optimistic removal; rollback on 409, then refetch          | `frontend/src/features/booking/booking-api.test.tsx`          |
| Practice-tz today and the 62-day horizon                   | `frontend/src/features/booking/booking-week.test.ts`          |
| User-only; confirm before POST; 201 / 409 / 422 outcomes   | `frontend/src/routes/BookAppointment.test.tsx`                |
| The race itself (exactly one winner, no deadlock)          | `backend/tests/race/concurrent-booking.test.ts` (3.3)         |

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
