# Shorter feedback (design)

Date: 2026-11-23. The owner approved five measures, after measurements on 2026-11-23: a deployed
change waited about 29 minutes (local tests 7, CI on the branch 11, CI again on `main` 11), and
iPhone-only problems took a full round per attempt. No check is dropped or weakened.

## Approaches considered

| | Approach | Trade-off | |
|---|---|---|---|
| A | The five measures below | Small, each on its own; CI's content stays the same | **Chosen by the owner** |
| B | Devices side by side in CI too | 198 s instead of 535 (measured on 2 cores), but about 5.4 GB of memory (on Windows); the runner has 2 GB and is central infrastructure | Rejected |
| C | Fewer tests or devices in CI | Faster, but weaker | Rejected |

## 1. Deploy after one green run

A deploy needs a clean `main`, equal to `origin/main`, whose **files are identical** to a commit
with a successful Validate run (same Git tree). A squash merge of an up-to-date branch is. The run
on `main` still follows; when it fails, tell the owner and roll back.

`scripts/deploy.sh` checks this, backs up, keeps the running image as `vektor-app:previous`,
deploys and checks the health. `--check` only checks. `--rollback` starts the previous image again
(not the database: a migration that can't run with the previous version needs the owner).

## 2. Devices side by side locally

Locally Playwright runs the three projects at once (`workers: 3`, one worker per project). Each
has its own port and database, which `e2e/serve.ts` makes **new for every run** (only names that
start with `vektor_e2e`), like CI's. With `E2E_DATABASE_URL` set (CI, `ci/validate.sh`) it stays
one server, one database, one worker. A server already on the port is an error, not reused: it
could be an old build.

## 3. Shorter waits

Where a test waits for the 15-second retry after the server comes back and checks something else,
it sends the `online` event, as a phone does. The retry itself stays covered by
"logs a whole workout …" on Android.

## 4. Test version

`compose.preview.yaml`, project `vektor-preview`: an app and a database of its own, built from
whatever is checked out, reached on the tailnet at port 8443 of the same name
(`https://vektor.<tailnet>.ts.net:8443`). Another port is another origin: its own home-screen
app, settings and offline data.

- **May run unvalidated code**, so it can't reach production: the Tailscale container joins a
  network `vektor-preview` that only the test app shares. Its services are called `preview-app`
  and `preview-db`, never `app` or `db`. No production secret. Tailnet only, Funnel off.
- **No way out:** Docker Desktop gives containers a way to the PC, where production's app listens
  too and has no login. Found by trying it after the first version; so every network of the test
  version is internal, it has no port on the PC, and `scripts/preview.sh` proves it at each start.
- **Recognisable:** built with `VEKTOR_VARIANT=test`: the name "Vektor test" and other icons
  (`public-test/`).
- **First, and waited for (owner, 2026-11-24):** every change the owner can see or use goes there for
  their check before Validate, merge and deploy. Until then the rule named only what the real iPhone
  can show, which left open what counts and whether to wait: Future 5 was deployed before the check,
  Future 6 wasn't on the test version at all.
- Its data is throwaway: `down -v` resets it, also when a branch's migration was changed.
- *Builder's call:* no marker inside the app; the name and icon tell them apart.

## 5. Standing yes for deploys

The builder deploys every validated, merged change without asking, and reports it afterwards. A
change that could lose data or that can't be rolled back is still asked first (*builder's call*).
Since 2026-11-24 a visible change has passed the owner's check in the test version by then, and a
change of only documents isn't deployed.
