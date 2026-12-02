import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CHALLENGE_XP, offset, pathFromMeters, pickMissions, rectangle, type GpsPoint } from '@run-territory/engine';
import { buildApp } from '../src/app';
import { createPool } from '../src/db';
import { migrate } from '../src/migrate';
import { demoGrid, regionsFromGeoJson, upsertRegions } from '../src/regions';

const ORIGIN = { lat: -23.5874, lng: -46.6576 };
const db = createPool(process.env.TEST_DATABASE_URL ?? 'postgres://postgres@localhost:5432/runterritory_test');
const app = buildApp(db, { rateLimit: false });

beforeAll(async () => {
  await db.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await migrate(db);
  await app.ready();
});
afterAll(async () => {
  await app.close();
  await db.end();
});

type Player = { token: string; id: string; username: string };
async function register(username: string): Promise<Player> {
  const res = await app.inject({ method: 'POST', url: '/api/auth/register', payload: { username, email: `${username}@ex.com`, password: 'segredo123' } });
  expect(res.statusCode).toBe(201);
  const b = res.json();
  return { token: b.token, id: b.user.id, username };
}
async function raw(p: Player, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: unknown) {
  return app.inject({ method, url, payload: payload as any, headers: { authorization: `Bearer ${p.token}` } });
}
async function call(p: Player, method: 'GET' | 'POST' | 'DELETE', url: string, payload?: unknown) {
  const res = await raw(p, method, url, payload);
  if (res.statusCode >= 400) throw new Error(`${method} ${url} → ${res.statusCode} ${res.body}`);
  return res.json();
}
async function doRun(p: Player, pts: GpsPoint[]) {
  const run = await call(p, 'POST', '/api/runs');
  for (let i = 0; i < pts.length; i += 20) await call(p, 'POST', `/api/runs/${run.id}/points`, { points: pts.slice(i, i + 20) });
  return call(p, 'POST', `/api/runs/${run.id}/finish`);
}
const xpOf = async (p: Player) => (await db.query('SELECT xp FROM users WHERE id = $1', [p.id])).rows[0].xp as number;

let ana: Player, bia: Player, caio: Player;

describe('missões diárias e semanais', () => {
  it('lista 3 diárias e 2 semanais com progresso zerado', async () => {
    ana = await register('ana');
    bia = await register('bia');
    caio = await register('caio');
    const m = await call(ana, 'GET', '/api/missions');
    expect(m.filter((x: any) => x.period === 'day')).toHaveLength(3);
    expect(m.filter((x: any) => x.period === 'week')).toHaveLength(2);
    expect(m.every((x: any) => x.progress === 0 && !x.completed && !x.claimed)).toBe(true);
    // o servidor usa o mesmo sorteio do motor
    const dayKey = m.find((x: any) => x.period === 'day').periodStart;
    expect(m.filter((x: any) => x.period === 'day').map((x: any) => x.id)).toEqual(pickMissions(ana.id, 'day', dayKey).map((x) => x.id));
  });

  it('progresso sobe com a corrida', async () => {
    await doRun(ana, pathFromMeters(ORIGIN, rectangle(0, 0, 200, 200)));
    const m = await call(ana, 'GET', '/api/missions');
    for (const x of m.filter((x: any) => x.metric === 'runs')) expect(x.progress).toBe(1);
    for (const x of m.filter((x: any) => x.metric === 'distance_m')) expect(x.progress).toBeGreaterThan(780);
    for (const x of m.filter((x: any) => x.metric === 'captures')) expect(x.progress).toBe(1);
    const notDone = m.find((x: any) => !x.completed);
    if (notDone) expect((await raw(ana, 'POST', `/api/missions/${notDone.id}/claim`)).statusCode).toBe(409);
  });

  it('resgatar missão concluída dá o XP uma vez só', async () => {
    const duda = await register('duda');
    // deixa todas as missões concluídas: 10 corridas longas, 10 conquistas e 10 tomadas hoje
    for (let i = 0; i < 10; i++) {
      await db.query(`INSERT INTO runs (user_id, status, state, distance_m, ended_at) VALUES ($1, 'finished', '{}', 50000, now())`, [duda.id]);
      await db.query(`INSERT INTO conquest_events (user_id, kind, area_m2) VALUES ($1, 'capture', 10000), ($1, 'steal', 100)`, [duda.id]);
    }
    const m = await call(duda, 'GET', '/api/missions');
    expect(m.every((x: any) => x.completed && !x.claimed)).toBe(true);
    const before = await xpOf(duda);
    for (const x of m) expect((await call(duda, 'POST', `/api/missions/${x.id}/claim`)).xpEarned).toBe(x.xp);
    const total = m.reduce((s: number, x: any) => s + x.xp, 0);
    expect(await xpOf(duda)).toBe(before + total);
    expect((await raw(duda, 'POST', `/api/missions/${m[0].id}/claim`)).statusCode).toBe(409);
    expect((await call(duda, 'GET', '/api/missions')).every((x: any) => x.claimed)).toBe(true);
  });

  it('não deixa resgatar missão que não foi sorteada para você', async () => {
    const mine = new Set((await call(bia, 'GET', '/api/missions')).map((x: any) => x.id));
    const other = ['d_run_1', 'd_km_2', 'd_km_5', 'd_capture_1', 'd_capture_3', 'd_steal_1', 'd_area_5k'].find((id) => !mine.has(id))!;
    expect((await raw(bia, 'POST', `/api/missions/${other}/claim`)).statusCode).toBe(404);
    expect((await raw(bia, 'POST', `/api/missions/nao-existe/claim`)).statusCode).toBe(404);
  });
});

describe('desafios entre amigos', () => {
  let challengeId: string;

  it('só desafia aliados; um desafio aberto por dupla', async () => {
    const body = { opponentId: bia.id, metric: 'distance', days: 7 };
    expect((await raw(ana, 'POST', '/api/challenges', body)).statusCode).toBe(403);
    await call(ana, 'POST', '/api/friends', { username: 'bia' });
    const c = await call(ana, 'POST', '/api/challenges', body);
    challengeId = c.id;
    expect(c).toMatchObject({ status: 'pending', role: 'challenger', rival: { username: 'bia' } });
    expect((await raw(ana, 'POST', '/api/challenges', body)).statusCode).toBe(409);
    expect((await raw(ana, 'POST', '/api/challenges', { ...body, days: 99 })).statusCode).toBe(400);
  });

  it('quem foi desafiado aceita (o desafiante não pode aceitar por ele)', async () => {
    expect((await raw(ana, 'POST', `/api/challenges/${challengeId}/accept`)).statusCode).toBe(404);
    const c = await call(bia, 'POST', `/api/challenges/${challengeId}/accept`);
    expect(c.status).toBe('active');
    expect(new Date(c.endsAt).getTime() - new Date(c.startsAt).getTime()).toBeCloseTo(7 * 86400_000, -4);
  });

  it('placar ao vivo e vencedor ao terminar o prazo, com XP dado uma vez', async () => {
    await doRun(bia, pathFromMeters(offset(ORIGIN, 1500, 0), rectangle(0, 0, 300, 300)));
    const live = (await call(bia, 'GET', '/api/challenges')).find((x: any) => x.id === challengeId);
    expect(live.me.score).toBeGreaterThan(1000);
    expect(live.rival.score).toBe(0);

    await db.query(`UPDATE challenges SET starts_at = starts_at - interval '1 hour', ends_at = now() WHERE id = $1`, [challengeId]);
    const before = await xpOf(bia);
    const [fromBia, fromAna] = await Promise.all([call(bia, 'GET', '/api/challenges'), call(ana, 'GET', '/api/challenges')]);
    const done = fromBia.find((x: any) => x.id === challengeId);
    expect(done).toMatchObject({ status: 'finished', result: 'won', winnerId: bia.id });
    expect(fromAna.find((x: any) => x.id === challengeId).result).toBe('lost');
    await call(bia, 'GET', '/api/challenges');
    expect(await xpOf(bia)).toBe(before + CHALLENGE_XP.WIN);
  });

  it('recusar e cancelar', async () => {
    await call(caio, 'POST', '/api/friends', { username: 'ana' });
    const c1 = await call(caio, 'POST', '/api/challenges', { opponentId: ana.id, metric: 'area', days: 3 });
    expect((await call(ana, 'POST', `/api/challenges/${c1.id}/decline`)).status).toBe('declined');
    const c2 = await call(caio, 'POST', '/api/challenges', { opponentId: ana.id, metric: 'conquests', days: 1 });
    expect((await raw(ana, 'POST', `/api/challenges/${c2.id}/cancel`)).statusCode).toBe(404);
    expect((await call(caio, 'POST', `/api/challenges/${c2.id}/cancel`)).status).toBe('cancelled');
  });
});

describe('disputas por bairro', () => {
  it('importa regiões de GeoJSON e da grade de teste', async () => {
    const fc = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', properties: { NOME: 'Vila Teste' }, geometry: { type: 'Polygon', coordinates: [[[-46.66, -23.59], [-46.65, -23.59], [-46.65, -23.58], [-46.66, -23.58], [-46.66, -23.59]]] } },
        { type: 'Feature', properties: { NOME: 'Sem geometria' }, geometry: null },
        { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } },
      ],
    };
    const parsed = regionsFromGeoJson(fc, { city: 'São Paulo', kind: 'bairro' });
    expect(parsed.map((r) => r.name)).toEqual(['Vila Teste']);
    expect(await upsertRegions(db, parsed)).toBe(1);
    expect(await upsertRegions(db, parsed)).toBe(1); // reimportar atualiza, não duplica
    expect(await upsertRegions(db, demoGrid(ORIGIN, 600, 3, 'Demo'))).toBe(9);
    const { rows } = await db.query('SELECT count(*)::int AS n FROM regions');
    expect(rows[0].n).toBe(10);
  });

  it('mostra quem domina cada região e o ranking do bairro', async () => {
    const regions = await call(ana, 'GET', `/api/regions?bbox=-46.70,-23.62,-46.60,-23.55`);
    const vila = regions.find((r: any) => r.name === 'Vila Teste');
    expect(vila.areaM2).toBeGreaterThan(1_000_000);
    expect(vila.leader.username).toBe('ana'); // a corrida da Ana foi dentro da Vila Teste
    expect(vila.myAreaM2).toBeGreaterThan(40_000);
    expect(vila.leader.share).toBeGreaterThan(0);
    expect(['Polygon', 'MultiPolygon']).toContain(vila.geom.type);

    const now = await call(bia, 'GET', `/api/regions/${vila.id}/ranking`);
    expect(now.rows[0]).toMatchObject({ rank: 1, username: 'ana' });
    const week = await call(bia, 'GET', `/api/regions/${vila.id}/ranking?period=week`);
    expect(week.rows[0].username).toBe('ana');
    expect(week.rows[0].value).toBeGreaterThan(40_000);
    expect((await raw(bia, 'GET', `/api/regions/99999/ranking`)).statusCode).toBe(404);
  });

  it('ranking geral por semana continua funcionando com o fuso do jogo', async () => {
    for (const by of ['area', 'distance', 'conquests'])
      for (const period of ['week', 'month', 'all']) {
        const rows = await call(ana, 'GET', `/api/rankings?by=${by}&period=${period}`);
        expect(rows.length).toBeGreaterThan(0);
      }
  });
});

describe('lenda do bairro e bairro da semana', () => {
  let vilaId: number;

  it('importar bairros já conta as corridas recentes que passaram por eles', async () => {
    const regions = await call(ana, 'GET', `/api/regions?bbox=-46.70,-23.62,-46.60,-23.55`);
    const vila = regions.find((r: any) => r.name === 'Vila Teste');
    vilaId = vila.id;
    expect(vila.legend).toMatchObject({ username: 'ana', runs: 1 });
  });

  it('quem corre mais vezes no bairro vira a lenda, mesmo sem dominar a maior área', async () => {
    const spot = offset(ORIGIN, -200, 300); // dentro da Vila Teste, longe do território da Ana
    const first = await doRun(bia, pathFromMeters(spot, rectangle(0, 0, 100, 100)));
    await doRun(bia, pathFromMeters(spot, rectangle(10, 10, 60, 60)));

    const vila = (await call(caio, 'GET', `/api/regions?bbox=-46.70,-23.62,-46.60,-23.55`)).find((r: any) => r.id === vilaId);
    expect(vila.leader.username).toBe('ana'); // a Ana continua com a maior área
    expect(vila.legend).toMatchObject({ username: 'bia', runs: 2 }); // mas a lenda é a Bia
    const ranking = await call(caio, 'GET', `/api/regions/${vilaId}/ranking`);
    expect(ranking.legend.map((l: any) => [l.username, l.runs])).toEqual([['bia', 2], ['ana', 1]]);
    const profile = await call(caio, 'GET', `/api/users/${bia.id}`);
    expect(profile.legendOf).toContainEqual(expect.objectContaining({ regionId: vilaId, name: 'Vila Teste', runs: 2 }));
    expect((await call(caio, 'GET', `/api/users/${ana.id}`)).legendOf.map((l: any) => l.name)).not.toContain('Vila Teste');

    // A Vila Teste é o único bairro de "São Paulo", então é sempre o bairro da semana: a corrida lá vale XP em dobro.
    expect(first.bonusXp).toBeGreaterThan(0);
    expect(first.bonusXp).toBeLessThanOrEqual(first.xpEarned / 2 + 1);
  });

  it('um bairro da semana por cidade', async () => {
    const p = await call(ana, 'GET', '/api/progress');
    expect(p.hotRegions.map((h: any) => h.city).sort()).toEqual(['Demo', 'São Paulo']);
    expect(p.hotRegions.find((h: any) => h.city === 'São Paulo').id).toBe(vilaId);
    const regions = await call(ana, 'GET', `/api/regions`);
    expect(regions.filter((r: any) => r.hot)).toHaveLength(2);
    expect((await call(ana, 'GET', `/api/regions/${vilaId}/ranking`)).region.hot).toBe(true);
  });
});

describe('sequência de dias e marcos da semana', () => {
  it('conta dias seguidos com corrida de pelo menos 500 m', async () => {
    const eva = await register('eva');
    expect((await call(eva, 'GET', '/api/progress')).streak).toMatchObject({ days: 0, ranToday: false });
    const add = (daysAgo: number, m: number) =>
      db.query(`INSERT INTO runs (user_id, status, state, distance_m, started_at, ended_at) VALUES ($1, 'finished', '{}', $3, now() - make_interval(days => $2), now())`, [eva.id, daysAgo, m]);
    await add(1, 1000);
    await add(2, 1000);
    await add(3, 100); // curta demais: não conta
    await add(4, 3000);
    let p = await call(eva, 'GET', '/api/progress');
    expect(p.streak).toMatchObject({ days: 2, ranToday: false }); // ainda vale até o fim de hoje
    await add(0, 800);
    p = await call(eva, 'GET', '/api/progress');
    expect(p.streak).toMatchObject({ days: 3, ranToday: true });
    expect(p.streak.week).toHaveLength(7);
  });

  it('baús de 5, 10 e 25 km na semana, resgatados uma vez', async () => {
    const fabi = await register('fabi');
    await db.query(`INSERT INTO runs (user_id, status, state, distance_m, ended_at) VALUES ($1, 'finished', '{}', 12000, now())`, [fabi.id]);
    const p = await call(fabi, 'GET', '/api/progress');
    expect(p.milestones.items.map((m: any) => [m.id, m.reached, m.claimed])).toEqual([
      ['mk_5', true, false],
      ['mk_10', true, false],
      ['mk_25', false, false],
    ]);
    const before = await xpOf(fabi);
    const r = await call(fabi, 'POST', '/api/milestones/mk_10/claim');
    expect(r.xpEarned).toBe(100);
    expect(await xpOf(fabi)).toBe(before + 100);
    expect(r.progress.milestones.items.find((m: any) => m.id === 'mk_10').claimed).toBe(true);
    expect((await raw(fabi, 'POST', '/api/milestones/mk_10/claim')).statusCode).toBe(409);
    expect((await raw(fabi, 'POST', '/api/milestones/mk_25/claim')).statusCode).toBe(409);
    expect((await raw(fabi, 'POST', '/api/milestones/mk_99/claim')).statusCode).toBe(404);
    // marcos não aparecem nem atrapalham as missões
    expect((await call(fabi, 'GET', '/api/missions')).some((m: any) => m.id.startsWith('mk_'))).toBe(false);
  });
});

describe('proteção de novato', () => {
  const island = offset(ORIGIN, 5000, 0);
  const areaOf = async (p: Player) => (await db.query('SELECT coalesce((SELECT area_m2 FROM territories WHERE user_id = $1), 0) AS a', [p.id])).rows[0].a as number;
  /** Corre em volta da ilha e devolve os eventos de conquista da corrida. */
  const encircle = async (p: Player) => {
    const pts = pathFromMeters(island, [[-300, -100], [100, -100], [100, 100], [-100, 100], [-100, -120]]);
    const run = await call(p, 'POST', '/api/runs');
    const events: any[] = [];
    for (let i = 0; i < pts.length; i += 20) events.push(...(await call(p, 'POST', `/api/runs/${run.id}/points`, { points: pts.slice(i, i + 20) })).events);
    await call(p, 'POST', `/api/runs/${run.id}/finish`);
    return { events };
  };
  let gil: Player, hugo: Player;

  it('a base de um jogador novo não pode ser tomada', async () => {
    gil = await register('gil');
    hugo = await register('hugo');
    await db.query(`UPDATE users SET created_at = now() - interval '30 days' WHERE id = $1`, [hugo.id]);
    await doRun(gil, pathFromMeters(island, [[0, 0], [5, 0]]));
    const base = await areaOf(gil);
    expect(base).toBeGreaterThan(2700);
    expect((await call(gil, 'GET', '/api/progress')).newbieProtection.active).toBe(true);

    const { events } = await encircle(hugo);
    const loop = events.find((e: any) => e.type === 'loop_capture');
    expect(loop).toBeTruthy(); // o Hugo conquista o laço em volta...
    expect(loop.stolen ?? []).toHaveLength(0); // ...mas não leva a base do Gil
    expect(await areaOf(gil)).toBeCloseTo(base, 0);
    const { rows } = await db.query(
      `SELECT ST_Area(ST_Intersection(a.geom, b.geom)::geography) AS o FROM territories a, territories b WHERE a.user_id = $1 AND b.user_id = $2`,
      [gil.id, hugo.id],
    );
    expect(rows[0]?.o ?? 0).toBeLessThan(0.5);
  });

  it('depois de 7 dias a proteção acaba', async () => {
    await db.query(`UPDATE users SET created_at = now() - interval '8 days' WHERE id = $1`, [gil.id]);
    expect((await call(gil, 'GET', '/api/progress')).newbieProtection.active).toBe(false);
    await db.query(`DELETE FROM territories WHERE user_id = $1`, [hugo.id]);
    const { events } = await encircle(hugo);
    expect(events.find((e: any) => e.type === 'loop_capture').stolen[0].username).toBe('gil');
    expect(await areaOf(gil)).toBe(0);
  });
});
