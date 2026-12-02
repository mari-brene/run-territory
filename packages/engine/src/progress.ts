// Sequência de dias, marcos da semana, bairro da semana, lenda do bairro e proteção de novato.
// Regras puras, compartilhadas entre servidor, app e testes.
import { levelFromXp } from './scoring';
import { stableHash } from './missions';

// ---------- sequência de dias ----------
const DAY_MS = 86_400_000;
const toDay = (key: string) => Math.floor(Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10)) / DAY_MS);
const fromDay = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

export interface Streak {
  /** Dias seguidos com corrida, contando hoje ou, se ainda não correu hoje, até ontem. */
  days: number;
  ranToday: boolean;
  /** Segunda a domingo da semana atual: correu naquele dia? */
  week: boolean[];
}

/**
 * Conta a sequência a partir dos dias (datas locais "AAAA-MM-DD") em que o jogador terminou uma corrida.
 * Se ainda não correu hoje, a sequência continua viva até o fim do dia.
 */
export function streakFrom(runDays: string[], today: string): Streak {
  const set = new Set(runDays.map(toDay));
  const t = toDay(today);
  const ranToday = set.has(t);
  let d = ranToday ? t : t - 1;
  let days = 0;
  while (set.has(d)) {
    days++;
    d--;
  }
  const dow = (new Date(t * DAY_MS).getUTCDay() + 6) % 7; // 0 = segunda
  const week = Array.from({ length: 7 }, (_, i) => set.has(t - dow + i));
  return { days, ranToday, week };
}
export const dayKey = fromDay;

// ---------- marcos da semana ----------
export interface Milestone {
  id: string;
  km: number;
  xp: number;
}
export const WEEK_MILESTONES: Milestone[] = [
  { id: 'mk_5', km: 5, xp: 50 },
  { id: 'mk_10', km: 10, xp: 100 },
  { id: 'mk_25', km: 25, xp: 250 },
];
export const findMilestone = (id: string) => WEEK_MILESTONES.find((m) => m.id === id);

export function milestoneProgress(weekDistanceM: number, claimed: Set<string>) {
  return WEEK_MILESTONES.map((m) => ({ ...m, reached: weekDistanceM >= m.km * 1000, claimed: claimed.has(m.id) }));
}

// ---------- bairro da semana ----------
export const HOT_REGION_XP_MULTIPLIER = 2;

/** Sorteia o bairro em destaque da semana em cada cidade. Determinístico: não precisa guardar no banco. */
export function pickHotRegions<T extends { id: number; city: string }>(regions: T[], weekKey: string): T[] {
  const byCity = new Map<string, T[]>();
  for (const r of regions) byCity.set(r.city, [...(byCity.get(r.city) ?? []), r]);
  const out: T[] = [];
  for (const [city, list] of byCity) {
    const sorted = [...list].sort((a, b) => a.id - b.id);
    out.push(sorted[stableHash(`${weekKey}|${city}`) % sorted.length]);
  }
  return out;
}

// ---------- lenda do bairro ----------
/** A lenda é quem mais correu dentro do bairro nesta janela, sem importar a área ou o ritmo. */
export const LEGEND_WINDOW_DAYS = 90;

// ---------- proteção de novato ----------
export const NEWBIE_PROTECTION = { DAYS: 7, UNTIL_LEVEL: 3 };

/** A base de um jogador novo não pode ser tomada nos primeiros dias, até ele chegar ao nível 3. */
export function isNewbieProtected(createdAt: Date, xp: number, now: Date, days = NEWBIE_PROTECTION.DAYS) {
  return now.getTime() - createdAt.getTime() < days * DAY_MS && levelFromXp(xp).level < NEWBIE_PROTECTION.UNTIL_LEVEL;
}
