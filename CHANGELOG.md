# Changelog

One entry per completed step, newest first.

## Repository and validation move (2026-12-02)

**What changed**
- The repository moved from the Alpacode-projects org to `lucaderooij/vektor` (private). GitHub
  redirects the old address; local clones were pointed at the new one.
- Validation no longer runs on the Alpacode CI runner (it serves only that org). Claude runs it on the
  PC: `bash scripts/validate.sh` checks out the pushed commit in a clean worktree, runs the same
  `ci/validate.sh`, and on a pass records it for `scripts/deploy.sh` and as a "Validate" status on the
  pull request. `.github/workflows/validate.yml` is removed.

**How to see it:** the "Validate" check on this pull request. Nothing in the app changed.

**Needs attention:** none.

## Future 11b-1 — Bodyweight exercises and your share (2026-11-27)

**What changed**
- **Bodyweight exercises** in Settings → Body profile: a page with every exercise you do with your
  bodyweight, each with your share and where it came from ("Push-up · 61 % · measured"), and "Add
  exercise" in the bar at the bottom.
- **The share dialog:** Weights or Bodyweight; optionally the matching exercise from the study; and the
  share from the study, calculated from your measured regular push-up, measured with your hands on a
  bathroom scale (reading ÷ latest weigh-in), or typed. An i explains it, with the sources.
- **Exercises:** a bodyweight exercise shows its share under its name, and its edit dialog has a Load
  row that opens the same dialog: one value in both places.
- **Records:** a bodyweight exercise's estimated 1RM counts your share × the weigh-in closest to the
  workout (within 30 days) + the added weight. Without such a weigh-in that workout gives none; a
  weigh-in added on a past date fills it. The heaviest set, volume and badges stay on the added weight
  (volume and badges with bodyweight: item 11c).
- Saved offline and synced like favourites. On the server: a table of your loads (an additive change).
- Four sources checked against the full papers and registered: Wurm et al. 2010 (push-up shares),
  Sánchez-Moreno et al. 2017 (pull-up load = bodyweight + added), Helms et al. 2014 and Iraki et al.
  2019 (rates of weight change, for the 30 days).
- Plan: the knowledge base now comes before accounts; 11c (volume and badges with bodyweight) is planned.
- CI: lint runs in two passes (`src/client`, then the rest), the same files as before: one pass of the
  whole repository ran out of memory on the runner (about 1 GB of heap in its 2 GB container).
- CI: the end-to-end step may take 40 minutes instead of 30 (it took 28.8 for 11a-2; the job's limit
  is 60).

**How to see it**
- Settings → Body profile → Bodyweight exercises; or Exercises → an exercise → Load.

**How it was tested**
- Unit tests for the study table, the shares, the weigh-in rule, the records and the sync; API tests for
  the new endpoint and table.
- End-to-end on iPhone, Android and desktop: both places one value, measuring and calculated, the
  records' 1RM with a weigh-in added on a past date, offline saving, Dutch, axe in both themes, 320 px.
- All local tests pass (Windows): 994 unit and API tests; end-to-end 746 passed, 6 skipped, 1 failed:
  the 11a-2 reminder-stepper test on Android, untouched here, passed 36/36 when run again.
- A fresh reviewer read the whole branch; its critical finding (a bodyweight-only exercise's 1RM was
  hidden on Records) and three important ones were fixed with tests.

**Calls I made (tell me if you want them different)**
- Push-up values cite Wurm et al. 2010 (full text read; no DOI) rather than Ebben et al. 2011 (the same
  data; full text unavailable). Hands raised 60 cm (41 %) is offered too. Chin-ups get no study value.
- A calculated share is saved as it is; measuring your push-up again doesn't update the variants.
- "Add exercise" lists your existing exercises; new ones are made on the Exercises tab.

**What needs attention**
- Your check in "Vektor test" passed (2026-11-27).

## Future 11a-2 — When a reminder asks, and the body pages' layout (2026-11-27)

**What changed**
- **"Ask when"** for each reminder (weight, body fat): opening the app (as before, the default),
  opening it in the morning (before 12:00), starting a workout (as the started workout opens; not on
  resuming), or finishing a workout (on Home after Finish; not after Discard).
- **"Repeat"**: every 1–90 days (as before), or every week on a day you choose. Weekly asks from that
  day on, until an entry or a Skip.
- An **i** beside "Ask when", for weight with "Finishing a workout": right after training you weigh
  less by the sweat you lost (Sawka et al. 2007, ACSM position stand; in the citation register).
- **The Weight and Body fat pages:** the reminder at the top as a closed row with a summary ("Finishing
  a workout · every Monday", or "Off"), opened only to change it; the history below it, the newest five
  and the rest behind "Show all"; the add button at the bottom, like "Start workout" on Home.
- The server keeps the new choices in your settings (an additive change).

**How to see it**
- In the app: Settings → Weight (or Body fat) → Reminder.

**How it was tested**
- Unit tests for the weekly rule and which moment asks; API tests for the settings.
- End-to-end on iPhone, Android and desktop: each moment (and not resuming or discarding), the morning
  by the clock, weekly with Skip, the controls and the i, the layout, Dutch, axe in both themes, 320 px.
- All local tests pass (Windows): 956 unit and API tests, 729 end-to-end (6 skipped: each is for other
  devices than the one it skips).

**Calls I made (tell me if you want them different)**
- Switching to "Every week" starts at today's weekday.
- The history shows five entries before "Show all"; the reminder row always starts closed.
- Reloading the app on the workout screen, or on Home right after finishing, can ask a reminder closed
  without Skip again, like reopening the app.
- Body fat has no i: sweat changes a weigh-in, not a body fat estimate.

**What needs attention**
- Your checks in "Vektor test" passed (2026-11-27): the timings, the layout, and the reminder moved
  above the history.
- A test of a double tap on Finish failed once on the iPhone in a full side-by-side run and passed in
  every rerun (288 runs of it at once included): a busy machine, not reproduced.
- The CI runner, and once Docker on this PC, couldn't look up Docker Hub or npm for a while; two
  Validate attempts of 11a failed on that alone.

## Future 11a — Body profile (2026-11-26)

**What changed**
- **Settings → Body profile**, at the top: height (cm, or feet and inches with imperial), birth date
  (shows your age), weight and body fat, and sex (female, male or not stated). Every field may stay
  empty.
- **Weight and Body fat pages:** add an entry (it starts at today, at your latest value), change or
  delete it (deleting asks first). One entry per day: adding on a day that has one replaces it, and
  says so.
- **Reminders** per kind, on or off, every 1–90 days (weekly for weight and monthly for body fat to
  start; off until you turn them on). When one is due, a pop-up in the middle of the screen asks for it
  as you open the app, never during a workout, with "Add entry" and "Skip" (waits a whole interval, on
  every device).
- Saved offline like workouts: an entry made with the server unreachable syncs later.
- The server keeps the entries in a new table and the profile in your settings; both stay on your
  server.

**How to see it**
- In the app: Settings → Body profile. Turn a reminder on on the Weight page, then close and reopen the
  app.

**How it was tested**
- Unit and API tests for the fields, ranges, entries, reminders being due, units and the offline
  queue.
- End-to-end on iPhone, Android and desktop: the section, both pages, pounds, offline, a deleted entry,
  the pop-up (due, Skip, closed, during a workout, both kinds), Dutch, axe in both themes, 320 px.
- All local tests pass (Windows): 933 unit and API tests, 705 end-to-end (6 skipped: each is for other
  devices than the one it skips).

**Calls I made (tell me if you want them different)**
- Reminders start off. Weight is entered to 0.1 kg (0.2 lb), body fat to 0.5 %.
- Without an entry, a new one starts at 75 kg (165 lb) and 20 %.
- The pop-up is decided once each time the app is opened or comes back to the front: a reminder turned
  on, or becoming due, while you use the app waits for the next time.
- Sex has no i yet: nothing uses it.

**Decided on the way (2026-11-26)**
- Entries don't expire (option B): they stay in the history and charts. A workout's figure from
  bodyweight (Future 11b) uses the weigh-in closest to it, at most 30 days away.

**What needs attention**
- Your check in "Vektor test" on the iPhone passed (2026-11-26).
- Small gap: a height above 8 ft 2 in (250 cm) greys out Save without saying why.
- A badges end-to-end test could leave History before it had loaded; it now waits for it.

## Citation register and yearly check (2026-11-26)

**What changed**
- **Every source the app shows is in one register** (`src/shared/citations.ts`): what it supports, where,
  its full reference and DOI, and each check with its verdict.
- **A test keeps it true:** it fails when a source shown in English or Dutch isn't in the register, when
  the register has a source the app doesn't show, or when a source's last check is more than 13 months
  old. So Validate stops when a yearly check is overdue.
- **A yearly review on 26 November**, as a local scheduled task ("Vektor: yearly citation review", first
  run 26 November 2027). It follows `docs/citations-review.md` and reports to you; a change to what the
  app shows waits for your approval.
- `node scripts/check-citations.ts` asks Crossref whether a source was retracted or corrected. Only DOIs
  are sent.

**The first check (today): all four sources are valid**
- No retraction, correction or other notice in Crossref for any of them.
- **Brzycki 1993** (estimated 1RM): valid. Comparison studies find rep equations accurate below 10 reps.
  Worth knowing: Nuzzo et al. 2024 (Sports Med 54:303–321), a meta-analysis of 952 tests, is stronger
  evidence on reps at a % of 1RM, but has tables only for bench press and leg press. Once the knowledge
  base knows which exercise is which, it could refine the estimate per exercise.
- **Reynolds et al. 2006** (up to 10 reps): valid; Mayhew et al. 2008 agrees.
- **McBride et al. 2009** (volume = weight × reps): valid. Later reviews say volume doesn't capture effort
  or muscle growth, which the app doesn't claim.
- **Zourdos et al. 2016** (RIR = 10 − RPE): valid; it is the scale's definition. Halperin et al. 2022
  finds people under-guess their reps left by about 1, which is about judging RIR, not the definition.

**What needs attention**
- Nothing in the app changed, so there was no check in "Vektor test" and it isn't deployed.
- The scheduled task runs only while the desktop app is open; if it's closed on 26 November, it runs on
  the next launch. It was saved in Auto mode (this session's); you can change that in the app.
- `bash ci/validate.sh` no longer fits on this PC: run one device after another, the 642 end-to-end tests
  take longer than Playwright's 15-minute local limit. That limit now applies only to the side-by-side
  local run; the one-after-another run (CI, and validate.sh here) has validate.sh's 30-minute limit.
- The Dutch strings cite "Reynolds e.a." but "McBride et al." and "Zourdos et al.". The register follows
  each as it is.

## Fix — a notice test that a busy machine could fail (2026-11-26)

**What changed**
- The test that a new notice lets taps through for half a second measured from the first frame after the
  notice appeared. On a busy machine that frame came late, so Validate on `main` after Future 10 measured
  385–398 ms of the 500 and failed (the same files had passed on the branch). It now measures from the
  moment the notice appears, so it is exact; it still fails at once when the wait is gone (22 ms).
- Before that, the first run on `main` failed because the CI runner couldn't reach the npm registry.
  Future 10 was rolled back from production until `main` passed again.

**What needs attention**
- Nothing. Only a test changed, so there was no check in "Vektor test".

## Future 10 — Progress: badges (2026-11-26)

**What changed**
- **Progress shows your 3 most recent badges**, under the records: each with its logo, name, the tier
  reached and its date. Tapping them opens the badges page.
- **Badges** is a page with every badge: those earned (newest first) and those still to earn, each with
  its tiers reached (e.g. 3/8), the highest tier and its date, and a bar with how far it is to the next.
- **The badges** (your choice A): Workouts (1, 10, 25, 50, 100, 250, 500, 1000), Volume (10 000 kg to
  2 500 000 kg), Time (10 to 500 h), Records beaten (1 to 250), and for every exercise you have done
  "Stronger": +10 %, +25 %, +50 % and +100 % on the heaviest weight of your first workout with it (with
  bodyweight alone: on its most reps).
- Every badge and tier has the same placeholder logo until the designs (Future 14).
- Worked out on the phone from your workouts, like the totals and records: a workout logged offline
  counts at once, and deleting a workout takes back what it earned. No server change.
- A long exercise name cut off on Progress now shows its whole "…" (also in the records).

**How to see it**
- In "Vektor test": Progress → Badges, at the bottom. Tap it for the badges page.
- Log or finish a workout heavier than your first one with an exercise: its Stronger badge moves up.

**How it was tested**
- Unit tests for every badge, tier and text, in kg, lb and Dutch.
- End-to-end on iPhone, Android and desktop: Progress and the page, pounds and Dutch, a workout finished
  and deleted with the server unreachable, axe in both themes, 320 px.
- All local tests pass (Windows): 865 unit and API tests, 636 end-to-end (6 skipped: each is for other
  devices than the one it skips).

**Calls I made (tell me if you want them different)**
- The amounts of the tiers above.
- Records beaten counts an exercise once per workout; the first workout with an exercise beats nothing.
- Stronger compares weights, not estimated 1RMs; with bodyweight alone it compares reps.
- On Progress, one badge per kind at its highest tier; when one workout earned several, in the order of
  the list above.
- Volume tiers are in kg; in pounds they show converted (22 046 lb), so a badge is the same on every
  setting.
- The bar runs from 0 (Stronger: from the first time) to the next tier, as its text says.

**What needs attention**
- Nothing: your check in "Vektor test" on the iPhone passed (2026-11-26).

## Clean-up — the server compresses what it sends (2026-11-26)

**What changed**
- The server gzips what it sends to a browser that accepts it (every browser does): the app's files and
  every answer of the API. The app's files are about a third of what they were, 718 kB to 233 kB, on
  every update and first install; a year of History and Progress some 170 kB to about 17 kB.
- Fonts and images are sent as they are: they are compressed already. A client that accepts no
  compression gets the same bytes as before.

**How to see it**
- Nothing looks different. An update of the app downloads faster, mostly on mobile data.

**How it was tested**
- New API tests: JSON, scripts and the app shell are gzipped to the same content; the cache headers stay;
  fonts, ranges and answers without a body are left alone; without `Accept-Encoding` nothing changes.
- All local tests pass (Windows): 828 unit and API tests, 618 end-to-end (6 skipped: each is for other
  devices than the one it skips), all through the compressing server.

**Calls I made (tell me if you want them different)**
- gzip, not Brotli: Brotli is somewhat smaller, but Hono's own compression has only gzip, and Brotli would
  need a new dependency or the files compressed in the build. Not worth it for one user over Tailscale.
- Small API answers are gzipped too, some 20 bytes more for one under 1 kB: the server can't know their
  size beforehand.

**What needs attention**
- Not visible, so there was no check in "Vektor test".
- Checked on this PC, not through Tailscale: the tailnet address can't be reached from here (Future 17),
  not even from Tailscale's own container. Its proxy is Go's standard one, which passes the browser's
  `Accept-Encoding` and the answer on unchanged, so the phone should get the same.

## Future 9 — Progress: personal records and favourites (2026-11-25)

**What changed**
- **Progress shows the records of your favourites**, at most three, under the totals. Tapping them opens
  all records.
- **Personal records** is a page for every exercise you have done: its heaviest set, its estimated 1RM,
  and the most reps with bodyweight alone, each with its date. The star chooses a favourite and takes it
  off.
- **The estimated 1RM** has an i with its formula and sources: Brzycki (1993), for sets of at most 10
  reps (Reynolds et al. 2006, for the bench and leg press). I checked both in the papers themselves.
- Works offline and counts what isn't synced yet, in kg or lb, English and Dutch.
- **After your first check (your changes):**
  - The records on Progress are one row, like the totals, each centred: the record, under it the exercise
    and the date. Three favourites at most, as you chose.
  - The stars are in the middle of their rows.
  - **Every pop-up in the app is in the middle of the screen.** Where the keyboard would cover it, it goes
    up as far as it must, and back when the keyboard closes. It follows the real keyboard, whatever its
    height. One that is too tall scrolls inside, and its buttons stay in view.
  - **No jerk when the keyboard opens or closes** (your video). iOS moves the whole screen to bring a field
    to the middle of what is visible, also when it is visible already, and differently on a scrolled page.
    A field in a pop-up now gets focus without that (WebKit's `preventScroll`), so only the pop-up moves:
    as far as it must, in the keyboard's own 0.3 s.
  - The search field for adding an exercise doesn't move while you type.
- **Future 10** now has tiers per badge and a temporary placeholder for their logos; designing the badges
  is a new Future 14, after the knowledge base (your changes). What came after it moved up by one.

**How to see it**
- Progress → Personal records. For the pop-ups: any of them, with and without a field.

**How it was tested**
- All local tests pass (Windows): 820 unit and API tests, 618 end-to-end (6 skipped: each is for other
  devices than the one it skips), on iPhone, Android and desktop viewports, with axe in both themes and
  at 320 px.
- I broke the app on purpose in 56 places, and in 81 more after your changes. Thirteen in all weren't
  caught at first; now all are.
- An older routines test could fail by chance: it looked at colours while a logged set was still fading in.
  It now waits for that (25 of 25 runs pass; before, 7 of 20).
- Two more older tests failed once each in full runs, for the same kind of reason (measuring while Home
  was loading; a page closed before its last change reached the server). They now wait for that too.
- Browsers in tests have no on-screen keyboard: they report one the way phones do. Your iPhone is where
  the real one is checked.
- Reviewing the code showed that the explanation of the estimate was set in capitals, which the tests had
  missed. Fixed, and tested as for every other explanation.

**Calls I made (tell me if you want them different)**
- A record is the most weight, then the most reps at it. Progress shows that one, or the reps of an
  exercise you only do with bodyweight.
- A record you equal later keeps its first date. A set of 0 reps doesn't count, and neither does the
  workout in progress until it is finished.
- The estimate leaves out sets over 10 reps. It is of sets to failure: logged reps in reserve aren't added
  to it, because neither paper covers that, so it can be too low.
- An exercise you also do with bodyweight alone has no estimate: its whole load isn't known. Change or
  delete the set when that was a mistake.
- Choosing a favourite doesn't move its row: the list stays by name.
- Without a weight a record on Progress says "reps", so "bodyweight" isn't repeated there.
- The keyboard moves a pop-up only as far as it must, instead of to the middle of what is left.
- On the iPhone the first press in a pop-up's field puts the caret where it was, not where you press; a
  second press places it.
- A fourth favourite opens a message instead of replacing one.
- An exercise without a record can't be favourited. A favourite whose workouts you delete stays, with "–".

**What needs attention**
- **Checked on the real iPhone in "Vektor test" (2026-11-25): passed,** the first version and your changes
  after it.
- One additive migration (a table for the favourites). It loses no data, and `--rollback` works; after a
  rollback the favourites aren't shown, and ones not synced yet wait until the new version is back.
- What the phone loads for History and Progress about doubles, to some 170 kB for a year of training: it
  now also has the weight and reps of every set, which the records are worked out from on the phone.

## Clean-up — the server's old History list, and room in CI (2026-11-25)

**What changed**
- The server's paged list of completed workouts is gone. Only an app from before History still asked
  for it.
- CI's end-to-end tests take less time, with every check kept: the tab labels are checked at all widths
  in one page instead of ten, and a trace is recorded only when a test is retried (they aren't uploaded).
- An older routines test could fail by chance; it now waits until the app is done loading.

**How to see it**
- Nothing looks different.

**How it was tested**
- All local tests pass (Windows): 769 unit and API tests, 486 end-to-end (6 skipped: each is for other
  devices than the one it skips). Fewer than before: 8 checks were of the removed list (2 are new), and
  30 tests of the tab labels are 6 now, with the same widths and limits.
- The whole suite on Linux, with 2 processors and 2 GB: 19.8 minutes, where CI took 24 to 26 of the 30
  it may. One test failed there once and passed on its retry: the routines test above.

**Calls I made (tell me if you want them different)**
- The limit of 30 minutes stays.

**What needs attention**
- An app that still has the old version can't load its History list until it is reloaded.
- Not visible, so there was no check in "Vektor test".

## Home and History, without the Workouts tab (2026-11-24)

**What changed**
- **The Workouts tab is gone** (your change). Five tabs: Home, Routines, Exercises, Progress, Settings.
  Finishing or discarding a workout leads to Home. `/workouts` is gone too, without a redirect.
- **Home lists at most three of today's sessions** (your change): those still to do first, then the
  latest workouts; under them "All history".
- **Start workout is always at the bottom of Home**, above the navigation bar (your change). Notices go
  above it and don't move it.
- **Explanations are behind a small i** (your change), with their source: volume on Home, Progress and
  Totals, and RIR and RPE in Settings. It is now a rule for every explanation to come.
- **History** is a page opened from Home. Sort by newest, oldest, longest or most volume; filter by
  period or date range, routine and exercise, together. "Show more" adds 30 workouts in place; it is
  as wide as the list, with more space around it (your change).
- **Back from a workout** leads to where you opened it, with the sort, filter and place as you left them.
- **Works offline,** over every workout, with what isn't synced yet. The details of the 30 newest
  workouts are on the device (was 20).

**How to see it**
- Open Vektor → Home → All history.

**How it was tested**
- New unit, API and end-to-end tests; the old ones that went through Workouts now go through Home and
  History. The count of tabs in them went from six to five; nothing else was loosened.
- All local tests pass (Windows): 775 unit and API tests, 510 end-to-end (6 skipped: each is for other
  devices than the one it skips), with axe in both themes and at 320 px.
- The whole suite also passed on Linux with one database for all three devices, as CI does: the Dutch
  tab labels keep apart. In an earlier run there three new tests failed, on what other tests had left;
  they were fixed.
- I broke the app on purpose in 76 places. Five breaks weren't caught at first; now all are.
- A screenshot showed the explanation on Progress cut off and others bold, which the tests had missed.
  Fixed, and tested now.

**Calls I made (tell me if you want them different)**
- With three planned sessions still to do, Home lists no finished ones; they are in History. A fourth
  planned one is in Start workout's choices.
- An explanation opens in a dialog, as the connection status does.
- Sort and filter aren't saved: opened from Home again, History starts fresh.
- Workouts that are equal in the sort are newest first.
- A routine is listed by its name of now; a deleted one by the name it had, with "(deleted)".
- For half a second after ending a workout Home lets taps go, so that a double tap on Finish doesn't
  start the next one: Start can be right under your finger.
- Going back to any page now returns to the place you left it, not only History.
- A workout started yesterday and finished after midnight is yesterday's, as in History, so Home doesn't
  list it.

**What needs attention**
- **Checked on the real iPhone in "Vektor test" (2026-11-25): passed,** the first version and the four
  changes after it.
- Found while reviewing, and fixed: data the phone saved for the old History would have kept every
  synced change on the device forever.
- After a rollback the app loads its data from the server once; changes not synced yet are kept.
- An older workout whose details aren't on the device needs a connection to open, as before.
- The server still had the old paged list, for an app that wasn't updated yet; it is gone now (above).

## Future 8 — Progress tab: totals (2026-11-24)

**What changed**
- **A Progress tab**, before Settings, with four metrics beside each other: time, workouts, volume and
  average volume per session (your change).
- **Tapping them opens a totals page**, which isn't in the navigation bar (your change). There you
  choose the period: all time, year, month or the last 30 days. It is saved, and Progress shows it.
- **Date range** on that page adds up exactly the days you enter, from and to. Progress never shows it.
- **A total volume from 100 000 is shown in thousands** on Progress (103k). The totals page is exact.
- Works offline, counts what isn't synced yet, in kg or lb, English and Dutch.

**How to see it**
- Open Vektor → Progress, and tap the totals.

**How it was tested**
- 87 new unit and API tests, and 24 end-to-end tests on iPhone, Android and desktop viewports, with
  axe in both themes and at 320 px.
- I broke the app on purpose in 48 places. One break wasn't caught at first (leaving a date range by
  choosing a period); now all are.
- All local tests pass (Windows): 740 unit and API tests, 423 end-to-end (6 skipped: each is for other
  devices than the one it skips). One earlier run of the new tests hung in the iPhone browser and was
  run again: a known fault of that browser on Windows.
- Ten years of workouts add up in a moment: making a date formatter per workout took over a second in
  the iPhone's browser engine, so they are kept.

**Calls I made (tell me if you want them different)**
- Average = volume ÷ completed workouts, those of bodyweight only too (they count as 0).
- The last 30 days are today and the 29 days before it.
- The period is saved per user, like the settings, so it is the same on every device.
- On Progress the time is in whole hours (minutes under an hour); exact on the totals page.
- "k" is rounded to the nearest thousand, also above a million (1 248k). Only the total volume is
  shortened, and only on Progress; Home stays exact.
- Where the four metrics don't fit in a row (small phones, long numbers) they are two and two.
- A date range starts as the period you were looking at, until today.
- Completed workouts are all workouts, free-form too. One in progress doesn't count yet.
- Time is each workout's time as History shows it. A workout you finished late counts its whole time;
  start and end can't be corrected.
- Until the server's totals were loaded once, the figures are "–": only the workouts finished on this
  device would be a wrong total.

**What needs attention**
- **Checked on the real iPhone in "Vektor test" (2026-11-24): passed.**
- **Its first validation failed:** the Dutch labels of six tabs are too close
  together under 360 px on Linux (2.6 to 3.2 px, where the tests ask for 3.5 to 4). I had measured them
  on Windows only. You chose to remove the Workouts tab instead of changing the labels, so this is
  merged and deployed with that (above).
- One small migration adds a setting with a default; it loses no data, and `--rollback` works. A period
  chosen but not synced before a rollback is refused by the version before.
- In that validation an older test (a notice's first half second, on iPhone) failed once and passed on
  its retry, as it did before.

## Fix — The workout screen no longer goes blank after a reload (2026-11-24)

**What changed**
- A change that has reached the server stays on the device until the server's copy of it is there
  too. Before, it could be let go first, and the workout in progress went blank until the server
  answered. Nothing was lost; it only wasn't shown.
- The same holds for routines, and for whatever screen is open.
- An answer that was already on its way when a change was sent no longer counts as that copy. It can
  be from before the change.

**How to see it**
- Nothing looks different. With a slow connection, reload during a workout: it stays on the screen.

**How it was tested**
- A new end-to-end test failed first on Android and desktop, with the screen blank, and passes now.
  Playwright's iPhone browser lets held requests through, so there it can't show the fault.
- 12 new unit tests. I broke the new rule in 13 ways; the tests caught each one.
- All end-to-end tests passed twice in a row (351 each).

**Calls I made (tell me if you want them different)**
- If the server's copy can't be loaded, the synced changes are kept and the next sync tries again.

**What needs attention**
- **Checked on the real iPhone in "Vektor test" (2026-11-24): passed.**
- Found on the way, not changed: after a reload, data saved for a screen you haven't opened since
  can't be refreshed, so synced changes are kept longer than needed. They only go once you open it.

## Future 7 — Home tab (2026-11-24)

**What changed**
- **A Home tab**, first in the bar; the app opens on it.
- **The week at the top,** Monday to Sunday: an orange tick on a day with a completed workout, a small
  dashed square while a planned session isn't done. Today has a bright border.
- **Today:** what is planned, with Start (one tap), and what you completed, which opens it. Nothing
  planned: the next session.
- **This week:** completed and planned workouts, and completed and planned volume, each with a bar.
- **Start workout** asks: today's planned workout, a free-form session, or another routine. While a
  workout is in progress it is Resume workout.
- Works offline, counts what isn't synced yet, in kg or lb, English and Dutch.

**How to see it**
- Open Vektor: it is the first screen.

**How it was tested**
- 50 new unit and API tests, and 12 end-to-end tests on iPhone, Android and desktop viewports, with
  axe in both themes and at 320 px. I broke the app on purpose in five places; the tests caught each
  one, after I made one test stricter.
- The first validation failed: one of the new tests counted on its workout being on History's first
  page, which isn't so when the devices share a database (CI). The test is fixed; the app was right.
- Two older tests that sometimes failed are fixed too, each shown to fail and then to pass under the
  timing that breaks it.

**Calls I made (tell me if you want them different)**
- A planned session is done only by a workout from that routine on that day. Done a day late, its own
  day stays open; the workout itself does count in the totals.
- Completed workouts are all workouts, free-form too, so "4 / 3" is possible.
- Volume is weight × reps over all sets (McBride et al. 2009, cited on the screen); bodyweight counts
  as 0.
- A weight your plan leaves open counts as last time's. When there is no last time the set isn't
  counted, and the screen says how many.
- What a routine repeats on now counts for the whole week, also for days before you set it.
- A missed session isn't marked as missed.
- The days can't be tapped: seven of them are too narrow for a safe tap on a small phone.
- Finishing a workout still goes to Workouts, not to Home.

**What needs attention**
- **Checked on the real iPhone in "Vektor test" (2026-11-24): passed.**
- An older bug, found on the way and not fixed here: after a reload the workout screen can go blank
  for a moment, when changes that just synced are let go before the server's copy has loaded. Nothing
  is lost. It can make an older test fail now and then.

## Process — Vektor test first (2026-11-24)

**What changed** (your decision)
- Every change you can see or use goes to "Vektor test" first and waits for your check on the iPhone,
  before validation, merge and deploy. One validation at the end.
- Your passed check is recorded on the same branch, so it needs no validation of its own.
- A change of only documents is merged but not deployed, so `--rollback` keeps returning to the
  version before.

**Why**
- The old rule named only what the real iPhone can show. Future 5 was deployed before your check, and
  Future 6 wasn't on "Vektor test" at all: that was my mistake.

**Corrected on the way**
- The flow in CLAUDE.md, the design documents, PLAN.md and the README now say the same. The local
  end-to-end tests take 4.5 minutes, not 2.

## Future 6 — Planned workouts (2026-11-24)

**What changed**
- **Start a workout from a routine:** on the routine's screen, or on Workouts with "Start from a
  routine", where the ones planned for today come first.
- **The session lists every planned exercise** with its sets, weight and reps, under a thin progress
  bar: a segment per exercise that fills per set.
- **The open exercise shows its planned sets** as dashed cells. Each set starts from the plan, so a
  set that went as planned is one tap on Log set.
- **All planned sets done:** "Next: Squat" takes you on, or "Add set" adds one more. When nothing is
  left, Finish workout turns orange.
- **The workout keeps its plan**, also when you change or delete the routine later.
- History shows the routine's name.
- Works offline like everything else, in kg or lb, RIR or RPE, English and Dutch.

**How to see it**
- Open Vektor → Routines → a routine → Start workout.

**How it was tested**
- New unit and API tests, and 9 end-to-end tests on iPhone, Android and desktop viewports, with axe
  in both themes. One pins a hazard I found while building: after the very last set, a double tap on
  Log set would have hit Finish workout.

**Calls I made (tell me if you want them different)**
- A weight or effort you left open starts from last time's same set. Once you change it today, the
  next open sets follow today's.
- What the plan does say always wins: if you lift less on set 1, set 2 still starts at its planned
  weight.
- Nothing opens by itself: after the last planned set you tap Next.
- You can finish with planned sets left, without a question.
- History counts only exercises that have sets, so a planned one you skipped doesn't count.
- The plan can't be changed during a workout, and today's values don't change the routine.

**What needs attention**
- **Checked on the real iPhone (2026-11-24): passed.**

## Future 5 — Routine builder tab (2026-11-24)

**What changed**
- **A Routines tab**, second after Workouts. Add a routine by name; it opens. Rename or delete it
  at the bottom of its screen.
- **Exercises with planned sets:** add exercises (or create one in the picker), reorder and remove
  them. Each has planned sets with reps, and a weight and effort if you want. Tap a set to change
  it: when all sets are the same, the change is for all of them unless you untick it. "Add set"
  copies the last one.
- **Repeat:** not, on days of the week, or every few days from a start date. The list and the
  routine show the next day.
- Works offline like everything else, in kg or lb, RIR or RPE, English and Dutch.
- An exercise in a routine can't be deleted, as with workouts.

**Fixed on the way**
- After the server refuses a change, the app now shows at once what the server has instead.
- Long names without spaces no longer make a screen scroll sideways.

**How to see it**
- Open Vektor → Routines. Starting a workout from a routine is Future 6.

**How it was tested**
- 115 new unit and API tests, and 13 end-to-end tests on iPhone, Android and desktop viewports,
  with axe in both themes.

**Calls I made (tell me if you want them different)**
- Every set has its own plan (so ramp-ups and back-off sets fit).
- A weight or effort may be left open; an open weight will be filled from last time when you train
  (Future 6).
- An added exercise starts with 3 sets of 8 reps, the rest open: only a starting point to change.
- "Every few days" counts from the start date on the calendar; a missed day doesn't shift it.
- Two routines may have the same name. At most 30 sets per exercise.

**What needs attention**
- **Checked on the real iPhone (2026-11-24): passed.**
- Seen, not changed: on a phone 360 px wide, the − and + in the set dialogs are 43 px wide instead
  of 44 (already so before). Your iPhone is wider.

## Fix — notices no longer move the page (2026-11-23)

**What changed**
- **Offline is in the title row:** an icon, "Offline" and the number of changes that wait, next to
  the workout time, in space that is always there. Tap it for the explanation. "Unreachable" and
  "Syncing" use the same place, because they are the same status.
- **"Can't reach Vektor" no longer comes and goes.** With the PC off and changes waiting, it went
  away for a second every 15 seconds, while the app checked again, and moved the page each time.
  Probably most of your lost taps. When the PC didn't answer at all, as when it sleeps, the
  app kept saying "Syncing"; a check now gets 8 seconds, and after two in a row without an answer
  it says "Unreachable".
- **Every other notice is in a bar at the bottom**, above the tab bar: a new version, changes the
  server refused, no storage, the install hint. It lies over the page, so nothing moves. It lets
  taps through for its first half second, so a tap you had started goes where you meant it. A newer
  notice goes on top of the ones already there.
- The page ends with as much extra space as the bar is high, so you can always scroll its last part
  clear of it.
- Keyboard focus is now scrolled clear of the tab bar too; it could end up behind it.

**How it was tested**
- The lost tap was reproduced first. New tests on the three devices check that nothing on the page
  moves, that a tap in progress lands, and that the label fits on a 320 px wide screen in both
  languages. They failed before the change.

**What needs attention**
- The bar covers the bottom of the screen until you answer it. That is the trade-off of a page that
  never moves.

Your checks of this change in "Vektor test" on your iPhone all passed (2026-11-23), as did the one
that "Vektor test" opens.

## Shorter feedback (2026-11-23)

**What changed** (your five measures)
1. **Deploy after one green run.** `scripts/deploy.sh` deploys when `main` has exactly the files that
   passed Validate on the branch. The run on `main` still follows; if it fails I tell you and roll
   back (`--rollback`).
2. **Local end-to-end tests run the three devices side by side**, each on a new database: about
   135 seconds instead of 420. CI is unchanged.
3. **Shorter waits** in the tests that waited for the sync retry without checking it. The retry
   stays covered on Android.
4. **A test version**, "Vektor test" with a violet icon, on port 8443 of the same address, with its
   own data. It can run code that isn't validated yet and can't reach production: in its first hour
   it still could, through this PC (it ran only validated code then); that is closed, and checked at
   every start (`scripts/preview.sh`).
5. **A standing yes for deploys**, recorded in CLAUDE.md.

**Fixed on the way**
- A new exercise could briefly be missing from the list when the app reloaded, or a slow request
  was retried, while it was being saved. No data was lost; it came back at the next refresh. The
  faster tests showed it.
- One end-to-end test could leave a workout that arrived during the next test.

**How to see it**
- In Safari on your iPhone, open `https://vektor.<tailnet>.ts.net:8443`, then Share → Add to Home
  Screen: "Vektor test" with the violet icon. It starts empty.

**Calls I made (tell me if you want them different)**
- I still ask before a deploy that could lose data or couldn't be rolled back.
- There is no marker inside the test version; its name and icon tell it apart. Don't log real
  workouts in it: its data can be thrown away.

## Fix — iPhone tab bar and blur at the top (2026-11-23)

**What changed**
- **The tab bar is at the bottom from the start.** At launch, iOS counts the screen without the
  status bar until the page scrolls or is taller than the screen (which is why Settings put it
  right). Short pages were sized to that smaller height, so the bar sat 62 points too high. In
  the installed app a page is now as tall as the whole screen.
- **Nothing is in the blurred area any more.** iOS 26 and later draw a blur over the top of
  installed apps, to 33 to 36 points below the status bar (measured in your screenshots). Titles,
  notices and pop-ups rest 40 points below the status bar. While you scroll, content slides into
  the blur and under the clock.
- Nothing changes in a browser tab, on Android or on desktop.

**How to see it**
- Tap Reload on the update bar, then close Vektor completely and open it: the bar is at the
  bottom, and titles, the offline notice and pop-ups are sharp.

**What I got wrong**
- The first two versions tried to make iOS leave the blur out, with a solid strip at the top edge
  (a rule read from WebKit's source, reported to work by another project). On your iPhone it
  doesn't. I had called the cause confirmed after your first check; it wasn't. Both strips are
  gone.

**Your decision**
- A first version filled the area with a plain band while scrolling. You disliked the band and
  accept the blur there, so the band is gone.

**Needs attention**
- **Checked on the real iPhone (2026-11-23): passed:** the tab bar, titles, notices and pop-ups at
  rest, and scrolling.
- While scrolling, content behind the clock is softened only by iOS's blur.

## Future 4 — Workout session: last time, and editing (2026-11-23)

**What changed**
- **Last time is on the open exercise.** Under its name you see the date and the sets of the
  most recent completed workout with that exercise, e.g. "80 × 8 RIR 2". The first set starts
  from last time's first set instead of 0 kg × 8; later sets still copy the previous set of
  today. It follows your units and RIR or RPE, and works without a connection.
- **Reorder exercises:** a new row under Add exercise (with two or more exercises) opens a list
  with up and down buttons, in a workout in progress and in a finished one.
- **A finished workout can grow:** add an exercise to it, and add sets to any exercise in it.
- **Effort** already followed your RIR or RPE choice everywhere since Future 2.
- Fixed on the way:
  - a wide set ("100 × 10", "102.5 × 8") spilled out of its cell;
  - the Add exercise search still held your previous search;
  - after closing some dialogs, keyboard and screen reader focus was lost.

**How to see it**
- Start a workout and add an exercise you have done before: "Last time" is under its name and the
  steppers start there. Add a second exercise and tap Reorder exercises.
- Open a finished workout: Add set is in each exercise, Add exercise and Reorder exercises below.

**Calls I made (tell me if you want them different)**
- Reordering uses up and down buttons and Save, not dragging: easier to hit in the gym, and it
  works with a keyboard and screen reader. Dragging can be added later.
- The first set also takes over last time's effort, as later sets already did from the set
  before.
- Adding **sets** to a finished workout is new too. You only asked for exercises, but one added
  afterwards could never have had a set.
- When you edit an old workout, a newer workout never counts as its "last time".
- An exercise without a last time shows nothing, rather than "first time".

**Needs attention**
- **Checked on the real iPhone (2026-11-23): passed.** Last time and the pre-filled first set,
  typing a weight right after adding an exercise, Reorder exercises, and Add set in a finished
  workout. The check also found two older iPhone problems, fixed separately (the entry above).
- Known gap: if you delete an exercise's last workout while offline, it shows no last time until
  the next sync.

## Future 3 — Automatic timezone (2026-11-23)

**What changed**
- **Vektor now knows your timezone.** Every time the app opens, and when it comes back from the
  background, it reads the phone's timezone and saves it to your settings if it changed. There
  is no question, no wait and no "change waiting to sync" notice; without a connection it is
  saved on the phone and synced later. "Today" and "this week" on the coming Home and Progress
  tabs will use it.
- **Settings shows it** at the bottom, read-only: e.g. "Europe/Amsterdam" with
  "UTC+01:00 · Set automatically from this device." (Dutch too).
- Workouts keep recording the timezone they were logged in, as before.

**How to see it**
- Open Vektor and tap Settings: the last section, Timezone, shows Europe/Amsterdam. After a
  trip to another timezone it follows the phone the next time you open the app.

**Calls I made (tell me if you want them different)**
- It is also checked when the app comes back to the foreground, not only on a fresh start: an
  installed iPhone app often resumes without restarting (e.g. after a flight).
- Settings shows the current UTC offset next to the name, and the name with spaces instead of
  underscores ("America/New York").
- It can't be set by hand, as you asked. If the phone ever reports no usable timezone, Settings
  shows "Not known yet" and new workouts count as UTC.

**Needs attention**
- **Checked on the real iPhone (2026-11-23): passed.** You followed the check steps for the
  Timezone section in the installed app.
- Known gap: going from one timezone to another and back twice without the app ever reloading
  leaves the last change unsaved until the next load.
- [PR #26](https://github.com/Alpacode-projects/vektor/pull/26), Validate green: 331 unit and API
  tests, 131 end-to-end tests. Two earlier runs of the same commit stalled on the CI machine.

## Future 2 — Settings (2026-11-22)

**What changed**
- **A Settings tab** (gear icon, after Exercises). Every choice applies at once, also without a
  connection, and is saved for your account, so it follows you to other devices:
  - **Units:** metric (kg) or imperial (lb). Weights are still stored in kg, now precisely
    enough that a weight typed in pounds always shows the same number again. In pounds the
    + and − buttons move 5 lb.
  - **Effort:** RIR or RPE. RPE runs 1–10; + on an empty field starts at RPE 8 (the same as
    RIR 2). The screen explains the scale with its source (Zourdos et al. 2016).
  - **Theme:** dark (Night, as before) or light (new: Day). Both meet WCAG AA contrast.
  - **Language:** English or Nederlands. Everything is translated.
- [PR #21](https://github.com/Alpacode-projects/vektor/pull/21), Validate green.

**How to see it**
- Open Vektor and tap Settings. Choose Imperial and RPE, start a workout and log a set: the
  steppers say LB and RPE, and the set reads e.g. "45 × 8, RPE 8". Choose Light and
  Nederlands: the whole app switches at once and stays that way after closing it.

**Calls I made (tell me if you want them different)**
- Pounds step by 5 (a 2.5 lb plate per side); any value can still be typed.
- Only Dark and Light, no "follow the phone" option (you asked for light or dark; it's easy to
  add).
- Set cells keep showing bare numbers ("45 × 8"); the unit is on the stepper label.
- The app icon and the splash screen when the app opens stay dark.

**Needs attention**
- **Checked on the real iPhone (2026-11-22): passed.** In the installed app, the light theme's
  status bar is readable, and Vektor reopens in Light and in the chosen language. This covers
  what CI can't: when iOS reads the status-bar style.

## Future 1 — Offline saving (2026-11-22)

**What changed**
- **Logging works without a connection, and when the PC that runs Vektor is off.** You can:
  - start, resume, finish and discard a workout;
  - add exercises, including creating a new one;
  - log, edit and delete sets;
  - edit or delete recent workouts in History.
- **Changes are kept on the phone first** (IndexedDB), then sent to the server in order as soon
  as it answers. The data the screens show is also kept on the phone, so the app opens with
  your data offline.
- **A bar shows the state:**
  - "You're offline" or "Can't reach Vektor", with how many changes are waiting;
  - "Syncing your changes…" when a sync takes a moment.
- **If the server refuses a change** (for example, it was deleted on another device), a notice
  says so and keeps the change until you confirm discarding it.
- **Conflicts are handled:**
  - If a workout was already in progress on the server, the offline session is logged into
    that workout instead of being lost.
  - If an exercise created offline already exists by name, the existing one is used.
- **Renaming and deleting an exercise** still need a connection, with every change synced.
- [PR #17](https://github.com/Alpacode-projects/vektor/pull/17), Validate green.

**How to see it**
- On the iPhone, open Vektor once with a connection. Turn mobile data off, start a workout and
  log a few sets. Close the app and open it again: the sets are still there, and the bar says
  how many changes are waiting. Turn data back on: the bar disappears and the workout is on
  the server (also visible on another device).

**Needs attention**
- **Checked on the real iPhone (2026-11-22): passed.** You followed the steps above
  successfully. This covers what CI can't: Playwright's WebKit stops blocking requests after a
  reopen, so one "still waiting" check runs only on Chromium.
- **iPhones don't sync in the background.** Changes are sent the next time Vektor is open
  with a connection.
- **Install the app to the home screen.** In a Safari tab, iOS may clear stored data after
  7 days without use; the installed app keeps it.

## Step 8 — Backups (2026-11-22) · version 1 complete

**What changed**
- A `backup` service on its own small image (the official Postgres image plus four scripts; no
  third-party backup tool) writes a `pg_dump` to `D:\vektor-backup` every day after 03:00
  (Amsterdam time).
- Catch-up when the newest backup is over 24 hours old, checked at start-up and every hour, so a
  sleeping PC doesn't miss days.
- 14 days are kept. A failed dump never replaces or deletes a good backup.
- On demand: `docker compose exec backup backup.sh`.
- Check a backup: `docker compose exec backup verify.sh /backups/<file>`. This restores it into
  a throwaway database and compares every table.
- Restore into the live database: stop the app, run `restore.sh <file> vektor --force`, start the
  app (see the README).
- CI checks all of this on every validation:
  - the start-up catch-up and the daily 03:00 rule;
  - no duplicate backups;
  - 14-day retention;
  - failure handling;
  - a full restore that matches every table's row count and checksum.
- [PR #12](https://github.com/Alpacode-projects/vektor/pull/12), Validate green.

**How to see it**
- `D:\vektor-backup` exists and holds the first backups, one from start-up and one on demand.
  A restore check of the on-demand backup matched every table.

**Needs attention**
- Backups stay on this PC only. Copies elsewhere and encryption are Future item 15 in PLAN.md.
- The 03:00 run itself hasn't happened yet. CI checks its rule by simulating the hour, and the
  folder should show a new file each morning.

## Step 7 — History (2026-11-22)

**What changed**
- **History** on the Workouts tab: completed workouts listed newest first. Each row shows the
  date in the workout's own timezone, then the start time, exercises, sets and duration. The
  year appears only for other years. "Show older workouts" loads 20 more at a time.
- **Workout detail:**
  - a "‹ Workouts" back link;
  - tap a set to change or delete it;
  - remove an exercise;
  - Delete workout.

  Every delete asks for confirmation first. An unknown link says the workout doesn't exist.
- Dates and times use British English conventions (22 Nov, 16:04).
- [PR #10](https://github.com/Alpacode-projects/vektor/pull/10), Validate green: 176 unit tests
  and 93 end-to-end tests. Impeccable's review asked for a back link, start times plus the year
  for older entries, and the DESIGN.md update; all done, verdict "ship".

**How to see it**
- Workouts → History. You checked this on the iPhone: your workout is listed and editable after
  closing and reopening the app.
- Restart check: after `docker compose down` and `up`, your workout (6 sets) was still there,
  read back through the API. This also settles the API persistence check left open in step 2.

**Needs attention**
- Nothing.

## Step 6 — Logging a workout (2026-11-22)

**What changed**
- Workouts: **Start workout**, or **Resume workout** with the start time when one is in progress.
  Only one workout can be in progress at a time.
- The workout screen, following your layout rules:
  - exercises stacked as lettered rows (A, B, C), with only one open at a time;
  - finished exercises ticked in orange, and **Add exercise** at the bottom, where you search or
    create one on the spot;
  - a single orange **Now** cell for the set you're doing, pre-filled from the previous set;
  - kg (±2.5), reps (±1) and RIR (±0.5) steppers, with typing also possible (comma decimals
    included);
  - RIR is optional ("–");
  - **Log set N**, and tap a logged set to change or delete it;
  - remove an exercise, **Finish workout**, or the quieter **Discard workout**, both confirmed.
    A workout with no sets can only be discarded.
- Effort is stored as RPE and shown as RIR (RIR = 10 − RPE, Zourdos et al. 2016). Every create
  uses an id chosen by the app, so a double tap or a retried request never logs a set twice.
- One small animation: the set you just logged slides in. It is off when your phone asks for
  reduced motion.
- [PR #8](https://github.com/Alpacode-projects/vektor/pull/8), Validate green: 84 end-to-end
  tests, including a full workout on iPhone, Android and desktop and resuming after a reload.
  Impeccable's review asked for eight fixes and all are handled. DESIGN.md describes the workout
  screen as built.

**How to see it**
- Workouts → Start workout. You checked this on the iPhone: it logs, survives closing the app,
  resumes, and finishes.

**Needs attention**
- Completed workouts don't have a list yet; that is step 7, next.
- Known WebKit limit: in text fields Safari uses its own highlight colour for selected text.

## Step 5 — Exercises (2026-11-22)

**What changed**
- The Exercises screen:
  - add from the field at the top;
  - tap an exercise to rename or delete it, with deleting confirmed first;
  - an error message appears right under the field when something is wrong.
- Rules:
  - names are 1 to 80 characters, trimmed, and unique ignoring case;
  - an exercise used in a workout can't be deleted (you're told why, and Delete stays off);
  - while Vektor can't be reached, saving is off and the screen says so.
- API: `GET/POST /api/exercises`, `PATCH/DELETE /api/exercises/:id`. Creates are idempotent:
  the app picks the id, so a retried save can't make a duplicate. Another user's exercises can't
  be seen, which prepares for accounts.
- New base text field; the dialog now holds a form, sits near the top on phones (above the
  keyboard) and lines up its buttons with its content. DESIGN.md describes both.
- [PR #6](https://github.com/Alpacode-projects/vektor/pull/6), Validate green: 136 unit and API
  tests and 75 end-to-end tests. Impeccable's review covered every state and asked for six fixes,
  all resolved.

**How to see it**
- Open Vektor → Exercises. You checked this: an added exercise is still there after closing and
  reopening the app.

**Needs attention**
- Nothing.

## Step 4 — Remote access and PWA (2026-11-22)

**What changed**
- A `tailscale` container (v1.104.7) joins your tailnet as `vektor` and serves
  `https://vektor.<tailnet>.ts.net` with a Tailscale HTTPS certificate. Access is tailnet only;
  Funnel is off. The node keeps its identity in the `vektor-tailscale` volume, so the auth key
  is only needed on first start.
- Vektor is an installable app: a manifest with the V icon and a service worker that stores the
  app shell. Workout data is never served from storage; it always comes live from the server.
- After a deploy, a bar says a new version is ready and waits for you to tap Reload, so a
  workout is never interrupted.
- When the phone is offline, or the PC is off or asleep, a notice says so and clears by itself
  when the connection returns.
- On iPhone, a small hint explains Share → Add to Home Screen until the app is installed or the
  hint is dismissed.
- [PR #4](https://github.com/Alpacode-projects/vektor/pull/4), Validate green: 96 unit tests and
  57 end-to-end tests.

**How to see it**
- On the iPhone with Tailscale on, open `https://vektor.<tailnet>.ts.net`. You checked this:
  it opens, it installs to the home screen and opens as an app, and it shows the offline notice
  in Airplane Mode.

**Needs attention**
- This PC can't open the address: Windows refuses the outgoing connection to the node (the
  iPhone and other devices are not affected). The cause is not yet known. A first guess, the
  `codex_sandbox_offline_block_*` firewall rules, was wrong: they apply only to the separate
  `CodexSandboxOffline` account, not to your account or the Tailscale service. On this PC the
  app is at http://127.0.0.1:3080.

## Step 3 — Design foundation (2026-11-22)

**What changed**
- You chose the visual world: the doujin circle-catalogue structure, rendered minimal, modern and
  high-end, in purple and orange, **Night** for version 1. It is recorded in PRODUCT.md, CLAUDE.md
  and the new DESIGN.md, together with your rules for the workout screen. Those rules cover:
  - stacked exercises, with only the active one open;
  - only the current set highlighted as "Now";
  - planned sets muted and marked "Planned";
  - a progress bar segmented per exercise that fills per set;
  - a tick for finished exercises;
  - "Add exercise" at the bottom of a free-form workout.
- Design tokens live in one file (`src/client/styles/tokens.css`). A test checks every text
  colour against its background for WCAG AA contrast, so a palette change can't quietly break
  readability.
- Self-hosted Geist font and bundled icons; nothing is loaded from an outside service.
- App shell: a bottom tab bar on phones, which clears the iPhone home indicator, and a side rail
  from tablet width up. It has Workouts and Exercises now, with room for the later tabs. The
  Workouts and Exercises screens show their empty states until steps 5 to 7 fill them.
- Base components:
  - buttons;
  - a number stepper with big − and + buttons that also accepts typed values, including a
    comma decimal such as "82,5" from the Dutch iPhone keyboard;
  - list rows with letter chips and a done tick;
  - a confirm dialog.
  All of them are shown together at `/design`, which is not in the navigation.
- App icon: a V of two strokes, violet and orange, on the Night ground (`public/icon.svg`, with
  PNGs and a maskable variant). Step 4 adds it to the install manifest.
- Impeccable's finish review asked for three fixes. They covered the active-tab marking on the
  phone and desktop and a visible keyboard focus on the stepper. A double focus outline turned up
  while fixing them and was also fixed. Its final verdict is "ship".

**How to see it**
- `npm run dev`, then open http://localhost:5173. It opens on Workouts; `/design` shows every
  component. Use the browser's phone view to see the tab bar.

**Builder decisions**
- The "faint" text colour for planned values is lighter than in the sketch (`#8e869b`), so it
  passes the AA contrast check. Planned sets are told apart mainly by the dashed outline and the
  "Planned" label.
- Destructive actions use a soft red, the only colour outside purple and orange, because deletes
  cannot be undone.
- Impeccable's anonymous usage ping is switched off (`IMPECCABLE_NO_TELEMETRY`), in line with
  your no-telemetry rule.

**Needs attention**
- Nothing now. The reviewer's non-blocking notes are kept for later steps:
  - the empty Workouts screen is plain until step 6/7 gives it content;
  - the phone shell shows no Vektor mark;
  - one motion moment, progress moving, belongs in step 6.

## Step 2 — Database, data model and Docker stack (2026-11-22)

**What changed**
- The version 1 data model in PostgreSQL 18 through Drizzle: `users`, `exercises`, `workouts`,
  `workout_exercises` and `sets`. IDs are UUIDs chosen by the client, and every table has
  `created_at` and `updated_at`. A migration creates the single owner user.
- The database enforces the spec's rules:
  - exercise names are unique per user, ignoring case, and 1–80 characters long;
  - a user can have only one workout in progress, and a workout can't end before it starts;
  - weight ≥ 0 with up to 2 decimals, reps ≥ 0, and RPE 1–10 in half points;
  - deleting a workout deletes its exercises and sets;
  - an exercise used in a workout can't be deleted.
- Every row carries `user_id`, and the database itself rejects a child row whose user differs from
  its parent's. This prepares for multiple accounts.
- `/api/health` now also checks the database and answers 503 when it is unreachable.
- The app applies migrations at start-up and exits if they fail, so it never runs against a
  half-migrated database.
- Tests run against PGlite (real Postgres in WebAssembly) with the real migrations: 52 tests.
- Docker: a `Dockerfile` (Node 24 Alpine, non-root, healthcheck) and `compose.yaml` with `app` and
  `db`. Both have healthchecks, and the data lives in the named volume `vektor-db`.
  `compose.dev.yaml` adds a separate development and e2e database (`vektor-dev` project,
  `127.0.0.1:5433`).
- CI also runs the e2e tests on a real Postgres container, checks that the committed migrations
  match the schema, builds the image and smoke-tests it (healthy, migrated, serves the app). It
  removes every container and image it creates.

**How to see it**
- `docker compose -f compose.dev.yaml up -d --wait`, then `npm run dev`, then open
  http://localhost:5173. It shows "Server: online", which now includes the database.
- Production stack (from `main`): `docker compose up -d --build --wait`, then
  http://127.0.0.1:3080/api/health.

**Builder decisions**
- The production app is on `127.0.0.1:3080` on this PC, not 3000, because Open WebUI already uses
  port 3000 here. You can change it with `VEKTOR_LOCAL_PORT` in `.env`.
- The persistence check used a row written with `psql`, because the first write API arrives in
  step 5. Steps 5 and 7 check it again through the API.
- In CI the image is built with the job's network: build containers on the CI daemon's default
  network cannot resolve DNS.

**Needs attention**
- `npm audit` reports 4 moderate findings in development-only tooling: an old esbuild inside
  drizzle-kit (its dev-server advisory). They don't ship in the app and the esbuild dev server is
  never run. Production dependencies have no findings.

## Step 1 — Repository, skeleton and CI (2026-11-22)

**What changed**
- New private repository [Alpacode-projects/vektor](https://github.com/Alpacode-projects/vektor).
- Node 24 project: a Vite + React 19 placeholder page served by a Hono API on one origin.
  `GET /api/health` answers `{ "status": "ok" }`. Unknown `/api/*` routes answer a JSON 404 in
  the shared error shape. Every other path returns the app, so deep links work on reload.
  Missing files under `/assets/` get a real 404, and traversal outside the client folder is
  blocked.
- TanStack Router (file routes) and TanStack Query, Tailwind CSS 4, and i18next (English) are
  wired from the start. The placeholder already shows its text through i18n.
- Checks: Prettier, ESLint (strict, type-aware), TypeScript (client, server and tooling
  separately), Vitest (29 tests), and Playwright on iPhone 17 (WebKit), Pixel 10 (Chromium) and
  desktop Chrome, with an axe WCAG 2.2 AA check (12 tests).
- `ci/validate.sh` runs all of the above plus the build, a check that the generated route tree
  is committed, and `npm audit` on production dependencies. The Validate workflow calls the
  pinned central workflow. Its [first run on `main`](https://github.com/Alpacode-projects/vektor/actions/runs/44985232606)
  passed.

**How to see it**
- `npm install`, then `npm run dev`, then open http://localhost:5173. It shows "Vektor" and
  "Server: online".
- `bash ci/validate.sh` runs the full CI validation locally.

**Builder decisions**
- The dev API runs with Node 24's built-in TypeScript support (`node --watch`) instead of
  `tsx`, which started very slowly under the dev launcher. Production runs code compiled by `tsc`.
- The production server listens on `127.0.0.1` unless `HOST` is set. The Docker image will set
  `0.0.0.0` in step 2, so nothing is exposed to the LAN by accident.
- Prettier formats code and config only, not Markdown, so the hand-written docs stay as written.

**Needs attention**
- Nothing.
