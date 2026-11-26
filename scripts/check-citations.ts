/*
 * Asks Crossref whether any source in the citation register has been retracted, corrected or given
 * another notice (Crossref holds the Retraction Watch database). Run during the yearly review
 * (docs/citations-review.md), never in CI: `node scripts/check-citations.ts`.
 *
 * Only the DOIs are sent, with a generic User-Agent: nothing about the owner or the app.
 * Exit code 1 when any source has a notice, is unknown to Crossref, or couldn't be checked.
 */
import { CITATIONS } from '../src/shared/citations.ts';

const API = 'https://api.crossref.org/works';
const HEADERS = { 'User-Agent': 'vektor-citation-check' };

interface Notice {
  type: string;
  doi: string;
  date: string;
}

interface Work {
  'updated-by'?: { type: string; DOI: string; updated?: { 'date-parts': number[][] } }[];
}

const dateOf = (parts: number[][] | undefined) => (parts?.[0] ?? []).join('-') || 'no date';

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** One request; Crossref's public pool limits the rate (429), so that is waited out a few times. */
async function getJson(url: string): Promise<{ status: number; body: unknown }> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: HEADERS });
    if (response.status === 429 && attempt < 4) {
      await wait(Number(response.headers.get('retry-after') ?? 2) * 1000 * attempt);
      continue;
    }
    return { status: response.status, body: response.ok ? await response.json() : null };
  }
}

/** The notices about one DOI: those its record names, and notices that point at it. */
async function noticesFor(doi: string): Promise<Notice[] | 'unknown'> {
  const work = await getJson(`${API}/${encodeURIComponent(doi)}`);
  if (work.status === 404) return 'unknown';
  if (work.status !== 200) throw new Error(`Crossref answered ${work.status}`);
  const named = ((work.body as { message: Work }).message['updated-by'] ?? []).map((u) => ({
    type: u.type,
    doi: u.DOI,
    date: dateOf(u.updated?.['date-parts']),
  }));

  const updates = await getJson(`${API}?filter=updates:${encodeURIComponent(doi)}&rows=20`);
  if (updates.status !== 200) throw new Error(`Crossref answered ${updates.status}`);
  const items = (
    updates.body as {
      message: {
        items: {
          DOI: string;
          'update-to'?: { type: string; DOI: string; updated?: { 'date-parts': number[][] } }[];
        }[];
      };
    }
  ).message.items;
  const pointing = items.flatMap((item) =>
    (item['update-to'] ?? [])
      .filter((u) => u.DOI.toLowerCase() === doi.toLowerCase())
      .map((u) => ({ type: u.type, doi: item.DOI, date: dateOf(u.updated?.['date-parts']) })),
  );

  const seen = new Set<string>();
  return [...named, ...pointing].filter((n) => !seen.has(n.doi) && seen.add(n.doi));
}

let failed = false;
for (const citation of CITATIONS) {
  if (citation.doi === null) {
    console.log(`${citation.id}: no DOI (${citation.doiNote ?? 'no reason given'})`);
    continue;
  }
  try {
    const notices = await noticesFor(citation.doi);
    if (notices === 'unknown') {
      failed = true;
      console.log(`${citation.id}: unknown to Crossref (${citation.doi})`);
    } else if (notices.length === 0) {
      console.log(`${citation.id}: ok (${citation.doi})`);
    } else {
      failed = true;
      for (const n of notices) console.log(`${citation.id}: ${n.type}, ${n.date}, ${n.doi}`);
    }
  } catch (error) {
    failed = true;
    console.log(
      `${citation.id}: unreachable (${error instanceof Error ? error.message : 'error'})`,
    );
  }
}
process.exitCode = failed ? 1 : 0;
