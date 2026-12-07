'use server';

import { z } from 'zod';

const schoolRecord = z.object({
  start_date: z.string().datetime({ offset: true }),
  end_date: z.string().datetime({ offset: true }),
  population: z.string().nullable(),
  annee_scolaire: z.string(),
});
const officialDates = z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), z.string());
const parisDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit',
});

async function fetchCalendar(url: URL) {
  const response = await fetch(url, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error('Calendrier indisponible.');
  return response.json();
}

/** Calendrier officiel de l'académie de Lille (zone B) et jours fériés métropolitains. */
export async function getNonWorkingDays({ year }: { year: number }) {
  if (!z.number().int().min(2000).max(2100).safeParse(year).success) throw new Error('Année invalide.');
  const schoolYears = [`${year - 1}-${year}`, `${year}-${year + 1}`];
  const schoolUrl = new URL('https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records');
  schoolUrl.searchParams.set('where', `location = 'Lille' AND annee_scolaire IN ('${schoolYears.join("','")}')`);
  schoolUrl.searchParams.set('limit', '100');
  const publicUrl = new URL(`https://calendrier.api.gouv.fr/jours-feries/metropole/${year}.json`);
  const [school, publicDays] = await Promise.all([fetchCalendar(schoolUrl), fetchCalendar(publicUrl)]);
  const records = z.object({ results: z.array(schoolRecord) }).parse(school).results
    .filter(record => record.population !== 'Enseignants');
  const holidayDates = Object.keys(officialDates.parse(publicDays));
  if (!holidayDates.length || schoolYears.some(schoolYear => !records.some(r => r.annee_scolaire === schoolYear))) {
    throw new Error('Calendrier incomplet.');
  }

  const dates = new Set(holidayDates);
  const from = Date.UTC(year, 0, 1);
  const until = Date.UTC(year + 1, 0, 1);
  for (const record of records) {
    const start = Date.parse(parisDate.format(new Date(record.start_date)));
    const end = Date.parse(parisDate.format(new Date(record.end_date)));
    // La date de fin est la reprise. Une période ponctuelle occupe sa seule journée.
    const exclusiveEnd = end === start ? end + 86400000 : end;
    for (let day = Math.max(start, from); day < Math.min(exclusiveEnd, until); day += 86400000) {
      dates.add(new Date(day).toISOString().slice(0, 10));
    }
  }
  return { dates: Array.from(dates).sort() };
}
