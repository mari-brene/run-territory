import { describe, expect, it } from 'vitest';
import { isNewbieProtected, milestoneProgress, pickHotRegions, streakFrom, WEEK_MILESTONES } from '../src';

describe('sequência de dias', () => {
  it('conta até hoje, ou até ontem se ainda não correu hoje', () => {
    expect(streakFrom(['2026-12-01', '2026-12-02', '2026-11-30'], '2026-12-02')).toMatchObject({ days: 3, ranToday: true });
    expect(streakFrom(['2026-12-01', '2026-11-30'], '2026-12-02')).toMatchObject({ days: 2, ranToday: false });
    expect(streakFrom(['2026-11-29', '2026-12-01'], '2026-12-02')).toMatchObject({ days: 1 });
    expect(streakFrom(['2026-11-28'], '2026-12-02')).toMatchObject({ days: 0 });
    expect(streakFrom([], '2026-12-02').days).toBe(0);
  });

  it('atravessa a virada de mês e marca a semana de segunda a domingo', () => {
    const s = streakFrom(['2026-11-30', '2026-12-01', '2026-12-02'], '2026-12-02'); // quarta-feira
    expect(s.days).toBe(3);
    expect(s.week).toEqual([true, true, true, false, false, false, false]);
  });
});

describe('marcos da semana', () => {
  it('marca alcançados e resgatados', () => {
    const p = milestoneProgress(10_000, new Set(['mk_5']));
    expect(p.map((m) => [m.id, m.reached, m.claimed])).toEqual([
      ['mk_5', true, true],
      ['mk_10', true, false],
      ['mk_25', false, false],
    ]);
    expect(WEEK_MILESTONES.every((m) => m.xp > 0)).toBe(true);
  });
});

describe('bairro da semana', () => {
  const regions = [
    { id: 3, city: 'SP' },
    { id: 1, city: 'SP' },
    { id: 2, city: 'SP' },
    { id: 9, city: 'Rio' },
  ];
  it('um por cidade, estável na semana, muda entre semanas', () => {
    const a = pickHotRegions(regions, '2026-11-30');
    expect(a.map((r) => r.city).sort()).toEqual(['Rio', 'SP']);
    expect(pickHotRegions([...regions].reverse(), '2026-11-30').map((r) => r.id).sort()).toEqual(a.map((r) => r.id).sort());
    const weeks = new Set(Array.from({ length: 12 }, (_, i) => pickHotRegions(regions, `2026-W${i}`).find((r) => r.city === 'SP')!.id));
    expect(weeks.size).toBeGreaterThan(1);
    expect(pickHotRegions([], 'x')).toEqual([]);
  });
});

describe('proteção de novato', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  it('vale nos primeiros 7 dias e abaixo do nível 3', () => {
    expect(isNewbieProtected(new Date('2026-12-05T12:00:00Z'), 0, now)).toBe(true);
    expect(isNewbieProtected(new Date('2026-12-05T12:00:00Z'), 399, now)).toBe(true);
    expect(isNewbieProtected(new Date('2026-12-05T12:00:00Z'), 400, now)).toBe(false); // nível 3
    expect(isNewbieProtected(new Date('2026-12-02T12:00:00Z'), 0, now)).toBe(false); // 8 dias
    expect(isNewbieProtected(new Date('2026-12-09T12:00:00Z'), 0, now, 0)).toBe(false); // desligada
  });
});
