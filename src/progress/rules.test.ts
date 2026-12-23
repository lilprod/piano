import { describe, expect, it } from 'vitest';
import { advanceStreak, levelFor, localDay, visibleStreak, weekOf, type Streak } from './rules';

// La configuration TypeScript de `src` n'inclut pas les types de Node.
declare const process: { env: Record<string, string | undefined> };

const empty: Streak = { days: 0, lastDay: null, jokerUsedWeek: null };
const playOn = (...days: string[]) => days.reduce(advanceStreak, empty);

/** Exécute avec un autre fuseau ; Node relit TZ à chaque changement. */
function inZone<T>(zone: string, work: () => T): T {
  const previous = process.env.TZ;
  process.env.TZ = zone;
  try {
    return work();
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
}

describe('jours et semaines', () => {
  it('change de jour à minuit local, années comprises', () => {
    expect(localDay(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(localDay(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01');
    expect(playOn('2026-12-31', '2027-01-01').days).toBe(2);
    expect(playOn('2026-12-31', '2026-12-31').days).toBe(1);
  });

  it('commence la semaine le lundi', () => {
    expect(weekOf('2026-12-27')).toBe('2026-12-21');
    expect(weekOf('2026-12-28')).toBe('2026-12-28');
    expect(weekOf('2027-01-01')).toBe('2026-12-28');
  });

  it('dépend du fuseau actuel de l’appareil', () => {
    const instant = new Date('2026-12-23T23:30:00Z');
    expect(inZone('Europe/Paris', () => localDay(instant))).toBe('2026-12-24');
    expect(inZone('America/Montreal', () => localDay(instant))).toBe('2026-12-23');
  });

  it('ne casse ni ne gonfle la série au changement de fuseau', () => {
    const before = playOn('2026-12-23', '2026-12-24');
    // Retour vers l'ouest : la date recule.
    expect(advanceStreak(before, '2026-12-23')).toEqual(before);
    expect(visibleStreak(before, '2026-12-23').days).toBe(2);
  });

  it('résiste au passage à l’heure d’été', () => {
    const days = inZone('Europe/Paris', () => [localDay(new Date(2027, 2, 27)), localDay(new Date(2027, 2, 28)), localDay(new Date(2027, 2, 29))]);
    expect(playOn(...days).days).toBe(3);
  });
});

describe('joker', () => {
  it('couvre un jour manqué, une seule fois par semaine', () => {
    // Semaine du 21 décembre : le 22 puis le 24 sont manqués.
    const once = playOn('2026-12-21', '2026-12-23');
    expect(once).toEqual({ days: 2, lastDay: '2026-12-23', jokerUsedWeek: '2026-12-21' });
    expect(advanceStreak(once, '2026-12-25')).toMatchObject({ days: 1, jokerUsedWeek: '2026-12-21' });
  });

  it('redevient disponible la semaine suivante', () => {
    const state = playOn('2026-12-21', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-30');
    expect(state).toEqual({ days: 8, lastDay: '2026-12-30', jokerUsedWeek: '2026-12-28' });
  });

  it('ne couvre pas deux jours manqués', () => {
    expect(playOn('2026-12-21', '2026-12-24').days).toBe(1);
  });

  it('affiche 0 pour une série rompue, sans consommer le joker', () => {
    const state = playOn('2026-12-21', '2026-12-22');
    expect(visibleStreak(state, '2026-12-24')).toEqual(state);
    expect(visibleStreak(state, '2026-12-25').days).toBe(0);
  });
});

it('niveaux : 100 × n × (n − 1) XP', () => {
  expect([0, 199, 200, 599, 600, 1199, 1200].map(levelFor)).toEqual([1, 1, 2, 2, 3, 3, 4]);
});
