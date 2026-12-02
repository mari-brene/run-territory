// Sequência de dias, marcos da semana, bairro da semana e proteção de novato do jogador logado.
import type { FastifyInstance, preHandlerHookHandler } from 'fastify';
import { z } from 'zod';
import { findMilestone, isNewbieProtected, levelFromXp, milestoneProgress, NEWBIE_PROTECTION, streakFrom } from '@run-territory/engine';
import { config } from './config';
import { withTx, type Db } from './db';
import { periodBounds, periodTotals } from './gamification';
import { hotRegions } from './regionGame';
import { HttpError } from './runService';

/** Corridas menores que isso não contam para a sequência de dias (evita abrir e fechar o app só para marcar o dia). */
export const STREAK_MIN_DISTANCE_M = 500;

async function progressFor(db: Db, userId: string, newbieProtectionDays: number) {
  const { rows: days } = await db.query(
    `SELECT DISTINCT to_char(started_at AT TIME ZONE $2, 'YYYY-MM-DD') AS d
     FROM runs WHERE user_id = $1 AND status = 'finished' AND distance_m >= $3 AND started_at > now() - interval '400 days'`,
    [userId, config.timezone, STREAK_MIN_DISTANCE_M],
  );
  const today = await periodBounds(db, 'day');
  const week = await periodBounds(db, 'week');
  const weekTotals = await periodTotals(db, userId, week.start, week.end);
  const { rows: claims } = await db.query('SELECT mission_id FROM mission_claims WHERE user_id = $1 AND period_start = $2', [userId, week.key]);
  const { rows: u } = await db.query('SELECT created_at, xp FROM users WHERE id = $1', [userId]);
  const protectedNow = newbieProtectionDays > 0 && isNewbieProtected(u[0].created_at, u[0].xp, new Date(), newbieProtectionDays);
  return {
    streak: streakFrom(days.map((r) => r.d), today.key),
    milestones: {
      weekStart: week.key,
      endsAt: week.end,
      distanceM: weekTotals.distance_m,
      items: milestoneProgress(weekTotals.distance_m, new Set(claims.map((c) => c.mission_id))),
    },
    hotRegions: await hotRegions(db),
    newbieProtection: protectedNow
      ? { active: true, until: new Date(new Date(u[0].created_at).getTime() + newbieProtectionDays * 86_400_000), untilLevel: NEWBIE_PROTECTION.UNTIL_LEVEL }
      : { active: false },
  };
}

export function registerProgress(app: FastifyInstance, db: Db, auth: preHandlerHookHandler, opts: { newbieProtectionDays?: number } = {}) {
  const days = opts.newbieProtectionDays ?? config.newbieProtectionDays;

  app.get('/api/progress', { preHandler: auth }, async (req) => progressFor(db, req.userId, days));

  app.post('/api/milestones/:id/claim', { preHandler: auth }, async (req) => {
    const { id } = z.object({ id: z.string().min(1).max(20) }).parse(req.params);
    const m = findMilestone(id);
    if (!m) throw new HttpError(404, 'marco não encontrado');
    await withTx(db, async (tx) => {
      const week = await periodBounds(tx, 'week');
      const totals = await periodTotals(tx, req.userId, week.start, week.end);
      if (totals.distance_m < m.km * 1000) throw new HttpError(409, `corra ${m.km} km nesta semana para abrir este baú`);
      const ins = await tx.query(
        `INSERT INTO mission_claims (user_id, mission_id, period_start, xp) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
        [req.userId, m.id, week.key, m.xp],
      );
      if (!ins.rowCount) throw new HttpError(409, 'prêmio já resgatado');
      await tx.query('UPDATE users SET xp = xp + $2 WHERE id = $1', [req.userId, m.xp]);
    });
    const { rows } = await db.query('SELECT xp FROM users WHERE id = $1', [req.userId]);
    return { xpEarned: m.xp, xp: rows[0].xp, ...levelFromXp(rows[0].xp), progress: await progressFor(db, req.userId, days) };
  });
}
