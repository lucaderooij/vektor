/*
 * Every source the app shows (the owner's rule: all knowledge carries a citation), each checked once a
 * year (decided 2026-11-26; the review: docs/citations-review.md). A string that shows a source has a
 * key ending in `Source`, or is `source`, in en.json and nl.json; it starts each source (`;` between
 * two) with an entry's `cite` in that language. citations.test.ts holds the app to this register.
 */

export type Verdict = 'valid' | 'improved' | 'disproven';

export interface Check {
  /** YYYY-MM-DD. Written only for a check that was done. */
  on: string;
  verdict: Verdict;
  note: string;
}

export interface Citation {
  id: string;
  /** How the app's strings start this source, per language. */
  cite: { en: string; nl: string };
  reference: string;
  doi: string | null;
  /** Why there is no DOI; required when `doi` is null. */
  doiNote?: string;
  /** What in the app it supports. */
  supports: string;
  usedIn: string[];
  /** Oldest first. */
  checks: Check[];
}

/** A year and a month's grace. */
export const MAX_MONTHS_SINCE_CHECK = 13;

/** The date `months` later, clamped to the end of a shorter month. */
function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  first.setUTCDate(Math.min(day, lastDay));
  return first.toISOString().slice(0, 10);
}

/** True when the newest check is more than 13 months before `today` (YYYY-MM-DD). */
export function isOverdue(citation: Citation, today: string): boolean {
  const newest = citation.checks
    .map((c) => c.on)
    .sort()
    .at(-1);
  return newest === undefined || today > addMonths(newest, MAX_MONTHS_SINCE_CHECK);
}

const FIRST_CHECK = '2026-11-26';

export const CITATIONS: Citation[] = [
  {
    id: 'brzycki-1993',
    cite: { en: 'Brzycki (1993)', nl: 'Brzycki (1993)' },
    reference:
      'Brzycki M. Strength testing — predicting a one-rep max from reps-to-fatigue. Journal of Physical Education, Recreation & Dance 64(1):88–90, 1993.',
    doi: '10.1080/07303084.1993.10606684',
    supports: 'The estimated 1RM formula: weight ÷ (1.0278 − 0.0278 × reps).',
    usedIn: ['Personal records'],
    checks: [
      {
        on: FIRST_CHECK,
        verdict: 'valid',
        note: 'No Crossref notice. Comparison studies (Mayhew et al. 2008, J Strength Cond Res 22(5)) find rep equations accurate below 10 reps to fatigue. Nuzzo et al. 2024 (Sports Med 54:303–321, doi:10.1007/s40279-023-01937-7) is stronger evidence on reps at %1RM, with tables for bench press and leg press only; worth considering once exercises have an identity (knowledge base).',
      },
    ],
  },
  {
    id: 'reynolds-2006',
    cite: { en: 'Reynolds et al. (2006)', nl: 'Reynolds e.a. (2006)' },
    reference:
      'Reynolds JM, Gordon TJ, Robergs RA. Prediction of one repetition maximum strength from multiple repetition maximum testing and anthropometry. Journal of Strength and Conditioning Research 20(3):584–592, 2006.',
    doi: '10.1519/R-15304.1',
    supports: 'The estimate uses sets of no more than 10 reps.',
    usedIn: ['Personal records'],
    checks: [
      {
        on: FIRST_CHECK,
        verdict: 'valid',
        note: 'No Crossref notice (also none for its second DOI, 10.1519/00124278-200608000-00020). Mayhew et al. 2008 agrees that equations are more accurate below 10 reps.',
      },
    ],
  },
  {
    id: 'mcbride-2009',
    cite: { en: 'McBride et al. (2009)', nl: 'McBride et al. (2009)' },
    reference:
      'McBride JM, McCaulley GO, Cormie P, Nuzzo JL, Cavill MJ, Triplett NT. Comparison of methods to quantify volume during resistance exercise. Journal of Strength and Conditioning Research 23(1):106–110, 2009.',
    doi: '10.1519/JSC.0b013e31818efdfe',
    supports: 'Volume as weight × reps, added up over all sets.',
    usedIn: ['Volume (Home, Progress, History, workouts)'],
    checks: [
      {
        on: FIRST_CHECK,
        verdict: 'valid',
        note: "No Crossref notice. Volume load is still the standard measure of external work; later reviews note it doesn't capture effort or muscle growth, which the app doesn't claim.",
      },
    ],
  },
  {
    id: 'zourdos-2016',
    cite: { en: 'Zourdos et al. (2016)', nl: 'Zourdos et al. (2016)' },
    reference:
      'Zourdos MC, Klemp A, Dolan C, et al. Novel resistance training-specific rating of perceived exertion scale measuring repetitions in reserve. Journal of Strength and Conditioning Research 30(1):267–275, 2016.',
    doi: '10.1519/JSC.0000000000001049',
    supports: 'RIR = 10 − RPE.',
    usedIn: ['Settings (effort unit)', 'Workouts (effort)'],
    checks: [
      {
        on: FIRST_CHECK,
        verdict: 'valid',
        note: 'No Crossref notice. RIR = 10 − RPE is the scale’s definition. Halperin et al. 2022 (Sports Med 52(2):377–390) finds reps left under-predicted by about 1, more accurately near failure: about judging RIR, not the definition.',
      },
    ],
  },
  {
    id: 'sawka-2007',
    cite: { en: 'Sawka et al. (2007)', nl: 'Sawka e.a. (2007)' },
    reference:
      'American College of Sports Medicine; Sawka MN, Burke LM, Eichner ER, Maughan RJ, Montain SJ, Stachenfeld NS. American College of Sports Medicine position stand. Exercise and fluid replacement. Medicine & Science in Sports & Exercise 39(2):377–390, 2007.',
    doi: '10.1249/mss.0b013e31802ca597',
    supports:
      'Right after exercise body weight is lower by the sweat lost: sweat rates are estimated by weighing before and after exercise.',
    usedIn: ['Weight page (reminder on finishing a workout)'],
    checks: [
      {
        on: '2026-11-27',
        verdict: 'valid',
        note: 'No Crossref notice. The abstract states that individual sweat rates can be estimated by measuring body weight before and after exercise; still the ACSM’s position stand on fluid replacement, and Sawka, Cheuvront & Kenefick 2015 (Sports Med 45 Suppl 1) keep the method.',
      },
    ],
  },
  {
    id: 'wurm-2010',
    cite: { en: 'Wurm et al. (2010)', nl: 'Wurm e.a. (2010)' },
    reference:
      'Wurm B, VanderZanden TL, Spadavecchia M, Durocher J, Bickham C, Petushek EJ, Ebben WP. Kinetic analysis of several variations of push-ups. 28th International Conference on Biomechanics in Sports (2010), ISBS Proceedings Archive. https://ojs.ub.uni-konstanz.de/cpa/article/view/4457',
    doi: null,
    doiNote:
      'Conference proceedings without a DOI. The same data appeared as Ebben et al. 2011 (J Strength Cond Res 25(10):2891–2894), whose full text could not be read; this full text was.',
    supports:
      'The share of body mass on the hands in push-ups (peak force on a force platform as a coefficient of body mass, Table 1): regular 0.64, feet raised 30.48 cm 0.70 and 60.96 cm 0.74, hands raised 30.48 cm 0.55 and 60.96 cm 0.41, bent knee 0.49.',
    usedIn: ['Bodyweight share (study values for push-ups)'],
    checks: [
      {
        on: '2026-11-27',
        verdict: 'valid',
        note: 'Full text read: Table 1 gives the coefficients above (23 recreationally fit young adults). No DOI, so not in Crossref. Gouvali & Boudolos 2005 (J Strength Cond Res 19(1):146–151) found 66 % regular and 53 % bent knee, close to these. The values are peak forces in a 2 s push-up; a scale in the start position reads a little lower, so the dialog calls measuring the most accurate.',
      },
    ],
  },
  {
    id: 'sanchez-moreno-2017',
    cite: { en: 'Sánchez-Moreno et al. (2017)', nl: 'Sánchez-Moreno e.a. (2017)' },
    reference:
      'Sánchez-Moreno M, Rodríguez-Rosell D, Pareja-Blanco F, Mora-Custodio R, González-Badillo JJ. Movement velocity as indicator of relative intensity and level of effort attained during the set in pull-up exercise. International Journal of Sports Physiology and Performance 12(10):1378–1384, 2017.',
    doi: '10.1123/ijspp.2016-0791',
    supports:
      'A pull-up lifts the whole body: its load is body mass + added weight (Methods, 1RM test).',
    usedIn: ['Bodyweight share (study value for pull-ups)'],
    checks: [
      {
        on: '2026-11-27',
        verdict: 'valid',
        note: 'No Crossref notice. Full text read (accepted manuscript): "PU maximal strength (1RM) was calculated as the sum of the maximum weight lifted and the subject’s BM". Pronated grip only, so it gives no value for chin-ups, which get none.',
      },
    ],
  },
  {
    id: 'helms-2014',
    cite: { en: 'Helms et al. (2014)', nl: 'Helms e.a. (2014)' },
    reference:
      'Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. Journal of the International Society of Sports Nutrition 11:20, 2014.',
    doi: '10.1186/1550-2783-11-20',
    supports:
      'Losing weight at about 0.5–1 % of bodyweight a week; with the gaining rate, why a weigh-in up to 30 days from a workout is at most about 2–4 % off.',
    usedIn: ['Bodyweight share and records (which weigh-in a workout uses)'],
    checks: [
      {
        on: '2026-11-27',
        verdict: 'valid',
        note: 'No Crossref notice. Full text read: the abstract recommends "bodyweight losses of approximately 0.5 to 1%/wk", and so does "Caloric intake for competition". A 2020 update by the same group (Roberts et al., J Hum Kinet 71) exists; the range is used here only as the usual pace of change.',
      },
    ],
  },
  {
    id: 'iraki-2019',
    cite: { en: 'Iraki et al. (2019)', nl: 'Iraki e.a. (2019)' },
    reference:
      'Iraki J, Fitschen P, Espinar S, Helms E. Nutrition recommendations for bodybuilders in the off-season: a narrative review. Sports 7(7):154, 2019.',
    doi: '10.3390/sports7070154',
    supports:
      'Gaining weight at about 0.25–0.5 % of bodyweight a week; with the losing rate, why a weigh-in up to 30 days from a workout is at most about 2–4 % off.',
    usedIn: ['Bodyweight share and records (which weigh-in a workout uses)'],
    checks: [
      {
        on: '2026-11-27',
        verdict: 'valid',
        note: 'No Crossref notice. Full text read: the abstract, section 2 and Table 1 give ~0.25–0.5 % of bodyweight a week (advanced: ~0.25 %). One sentence in section 2 says kg a week; the rest and the table say %, which is used.',
      },
    ],
  },
];
