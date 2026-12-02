// Regras de bairro que dependem do banco: bairro da semana (XP em dobro), lenda do bairro
// e quais bairros uma corrida visitou. Sem rotas aqui; ver progress.ts e gamification.ts.
import { HOT_REGION_XP_MULTIPLIER, LEGEND_WINDOW_DAYS, pickHotRegions, runXp } from '@run-territory/engine';
import { config } from './config';
import type { Db, Tx } from './db';

type Q = Db | Tx;

/** Segunda-feira da semana atual (data local) e o fim da semana. */
export async function currentWeek(db: Q): Promise<{ key: string; end: Date }> {
  const { rows } = await db.query(
    `SELECT to_char(date_trunc('week', now() AT TIME ZONE $1), 'YYYY-MM-DD') AS key,
            ((date_trunc('week', now() AT TIME ZONE $1) + interval '1 week') AT TIME ZONE $1) AS "end"`,
    [config.timezone],
  );
  return rows[0];
}

/** Bairros em destaque nesta semana (um por cidade). */
export async function hotRegions(db: Q) {
  const week = await currentWeek(db);
  const { rows } = await db.query('SELECT id, name, city FROM regions');
  return pickHotRegions(rows as { id: number; name: string; city: string }[], week.key).map((r) => ({ ...r, endsAt: week.end }));
}

/** Registra os bairros por onde a corrida passou (base da lenda do bairro). */
export async function recordRunRegions(tx: Tx, runId: string) {
  await tx.query(
    `INSERT INTO run_regions (run_id, region_id, user_id, run_at)
     SELECT DISTINCT r.id, g.id, r.user_id, r.started_at
     FROM runs r
     JOIN run_points p ON p.run_id = r.id AND p.accepted
     JOIN regions g ON ST_Intersects(g.geom, ST_SetSRID(ST_MakePoint(p.lng, p.lat), 4326))
     WHERE r.id = $1
     ON CONFLICT DO NOTHING`,
    [runId],
  );
}

/** Depois de importar bairros, conta as corridas recentes que já passaram por eles. */
export async function backfillRunRegions(tx: Tx) {
  await tx.query(
    `INSERT INTO run_regions (run_id, region_id, user_id, run_at)
     SELECT DISTINCT r.id, g.id, r.user_id, r.started_at
     FROM runs r
     JOIN run_points p ON p.run_id = r.id AND p.accepted
     JOIN regions g ON ST_Intersects(g.geom, ST_SetSRID(ST_MakePoint(p.lng, p.lat), 4326))
     WHERE r.status = 'finished' AND r.started_at > now() - make_interval(days => $1)
     ON CONFLICT DO NOTHING`,
    [LEGEND_WINDOW_DAYS],
  );
}

/**
 * XP extra por correr e conquistar no bairro da semana: a parte da corrida feita lá vale em dobro.
 * Distância: trechos entre pontos aceitos com as duas pontas dentro do bairro (saltos > 200 m não contam).
 */
export async function hotBonusXp(tx: Tx, runId: string): Promise<number> {
  const hot = await hotRegions(tx);
  if (!hot.length) return 0;
  const { rows } = await tx.query(
    `WITH h AS (SELECT ST_Union(geom) AS g FROM regions WHERE id = ANY($2)),
     p AS (SELECT seq, ST_SetSRID(ST_MakePoint(lng, lat), 4326) AS g FROM run_points WHERE run_id = $1 AND accepted),
     s AS (SELECT g, lag(g) OVER (ORDER BY seq) AS prev FROM p),
     d AS (
       SELECT ST_Distance(s.g::geography, s.prev::geography) AS m
       FROM s, h WHERE s.prev IS NOT NULL AND ST_Intersects(h.g, s.g) AND ST_Intersects(h.g, s.prev)
     )
     SELECT
       coalesce((SELECT sum(m) FROM d WHERE m < 200), 0)::float8 AS distance_m,
       coalesce((SELECT sum(ST_Area(ST_Intersection(e.geom, h.g)::geography)) FROM conquest_events e, h
                 WHERE e.run_id = $1 AND e.kind <> 'steal' AND e.geom && h.g), 0)::float8 AS area_m2,
       (SELECT count(*) FROM conquest_events e, h WHERE e.run_id = $1 AND e.kind = 'steal' AND ST_Intersects(e.geom, h.g))::int AS steals`,
    [runId, hot.map((r) => r.id)],
  );
  const r = rows[0];
  return runXp(r.distance_m, r.area_m2, r.steals) * (HOT_REGION_XP_MULTIPLIER - 1);
}

/**
 * Lenda de cada bairro: quem tem mais corridas lá nos últimos 90 dias (empate: quem passou por último).
 * `regionFilter` é um SQL que devolve os ids de bairro a considerar.
 */
export const legendSql = (regionFilter: string) => `
  SELECT DISTINCT ON (region_id) region_id, user_id, runs
  FROM (
    SELECT region_id, user_id, count(*)::int AS runs, max(run_at) AS last_at
    FROM run_regions
    WHERE region_id IN (${regionFilter}) AND run_at > now() - make_interval(days => ${LEGEND_WINDOW_DAYS})
    GROUP BY region_id, user_id
  ) c
  ORDER BY region_id, runs DESC, last_at DESC, user_id`;
