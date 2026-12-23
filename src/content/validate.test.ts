import { describe, expect, it } from 'vitest';
import type { Chart } from '../contracts';
import { createContentCatalog } from './catalog';
import { contentData } from './data';
import { buildChart } from './notation';
import type { ContentData } from './types';
import { validateContent } from './validate';

/** Copie du contenu réel, abîmée par `damage`. */
function errorsAfter(damage: (data: ContentData) => void): string {
  const data = structuredClone(contentData);
  damage(data);
  return validateContent(data).join('\n');
}

const chart = (data: ContentData, id: string): Chart => data.charts.find((item) => item.id === id)!;
const lesson = (data: ContentData, id: string) => data.lessons.find((item) => item.id === id)!;

describe('contenu', () => {
  it('passe le validateur', () => {
    expect(validateContent(contentData)).toEqual([]);
  });

  it('compte 55 leçons et 12 chansons', () => {
    expect(contentData.lessons).toHaveLength(55);
    expect(contentData.charts.filter((c) => c.kind === 'song')).toHaveLength(12);
    const catalog = createContentCatalog();
    for (const [instrument, count] of [['piano', 6], ['guitar', 5]] as const) {
      expect(catalog.worlds(instrument).map((w) => w.lessonIds.length)).toEqual(Array(count).fill(5));
      expect(catalog.songs(instrument)).toHaveLength(6);
    }
  });

  it('est servi par le catalogue', () => {
    const catalog = createContentCatalog();
    for (const instrument of ['piano', 'guitar'] as const) {
      const id = catalog.worlds(instrument)[0]?.lessonIds[0] ?? '';
      for (const step of catalog.lesson(id)?.steps ?? []) {
        if ('chartId' in step) expect(catalog.chart(step.chartId)?.instrument).toBe(instrument);
      }
    }
    expect((['C', 'G', 'D', 'Em', 'Am'] as const).every((name) => catalog.chordShape(name))).toBe(true);
    expect(catalog.lesson('inconnue')).toBeUndefined();
  });
});

describe('gammes et accords au piano', () => {
  const fingers = (id: string, from: number, count: number) =>
    contentData.charts
      .find((c) => c.id === id)!
      .notes.slice(from, from + count)
      .map((note) => note.finger)
      .join('');

  it('ont des doigtés justes', () => {
    expect(fingers('piano-5-2-ex1', 0, 16)).toBe('1231234554321321');
    expect(fingers('piano-5-3-ex1', 0, 16)).toBe('5432132112312345');
    expect(fingers('piano-5-4-ex1', 0, 16)).toBe('1231234554321321');
  });

  it('indiquent un doigt sur chaque note des mondes 5 et 6', () => {
    const notes = contentData.charts.filter((c) => /^piano-[56]-/.test(c.id)).flatMap((c) => c.notes);
    expect(notes.length).toBeGreaterThan(0);
    expect(notes.filter((note) => note.finger === undefined)).toEqual([]);
  });

  it.each([
    ['C', '531'],
    ['F', '521'],
    ['G', '531'],
    ['Am', '531'],
    ['Dm', '531'],
    ['Em', '521'],
  ])('place les doigts de l’accord %s', (name, expected) => {
    const groups = contentData.charts
      .filter((c) => c.instrument === 'piano')
      .flatMap((c) => c.notes)
      .filter((note) => note.chord === name);
    expect(groups.length).toBeGreaterThan(0);
    for (let i = 0; i < groups.length; i += 3) {
      expect(groups.slice(i, i + 3).map((note) => note.finger).join('')).toBe(expected);
    }
  });
});

describe('validateur', () => {
  const cases: [string, (data: ContentData) => void, string][] = [
    ['identifiant en double', (d) => d.lessons.push(d.lessons[0]!), 'Identifiant en double'],
    ['note en double', (d) => (chart(d, 'piano-1-1-ex1').notes[1]!.id = 'piano-1-1-ex1-n1'), 'en double'],
    ['référence absente', (d) => (d.charts = d.charts.filter((c) => c.id !== 'piano-1-1-ex1')), 'morceau inconnu'],
    ['leçon de monde absente', (d) => d.worlds[0]!.lessonIds.push('piano-1-9'), 'leçon inconnue'],
    ['prérequis inconnu', (d) => lesson(d, 'piano-1-1').requires.push('piano-9-9'), 'prérequis inconnu'],
    ['cycle', (d) => lesson(d, 'piano-1-1').requires.push('piano-1-1'), 'cycle'],
    ['notes non triées', (d) => chart(d, 'piano-1-1-ex1').notes.reverse(), 'non triées'],
    ['barre traversée', (d) => (chart(d, 'piano-1-1-ex1').notes[1]!.durationBeats = 3), 'dépasse la mesure'],
    ['touche occupée', (d) => (chart(d, 'piano-1-1-ex1').notes[0]!.durationBeats = 3), 'même touche'],
    ['corde occupée', (d) => (chart(d, 'guitar-1-1-ex1').notes[0]!.durationBeats = 3), 'même corde'],
    ['midi faux', (d) => (chart(d, 'guitar-1-1-ex1').notes[0]!.midi = 65), 'corde à vide + case'],
    ['note non enseignée', (d) => (chart(d, 'piano-1-1-ex1').notes[0]!.midi = 62), 'pas encore enseigné'],
    ['origine vide', (d) => (chart(d, 'piano-1-1-ex1').origin = ' '), 'origine'],
    ['mauvaise aide', (d) => Object.assign(lesson(d, 'piano-1-1').steps.at(-1)!, { aid: 'memory' }), 'aide du défi'],
    ['schéma faux', (d) => (d.chordShapes.find((s) => s.name === 'Em')!.frets[0] = 1), 'ne donnent pas'],
    ['leçon manquante', (d) => (d.lessons = d.lessons.filter((l) => l.id !== 'piano-4-5')), 'leçon piano-4-5 manquante'],
    ['chanson manquante', (d) => (d.charts = d.charts.filter((c) => c.id !== 'guitar-song-amazing-grace')), '5 chansons de guitar'],
    ['monde hors programme', (d) => d.lessons.push({ ...lesson(d, 'guitar-5-1'), id: 'guitar-6-1' }), 'hors programme'],
    ['exercice orphelin', (d) => d.charts.push({ ...chart(d, 'piano-1-1-ex1'), id: 'piano-1-1-ex9' }), 'jamais utilisé'],
  ];
  it.each(cases)('signale : %s', (_, damage, message) => {
    expect(errorsAfter(damage)).toContain(message);
  });

  it('contrôle les accords d’un morceau et leur enseignement', () => {
    const song = (instrument: 'piano' | 'guitar', bars: string) =>
      buildChart({
        id: `${instrument}-song-essai`,
        title: 'Essai',
        origin: 'Exercice original',
        instrument,
        kind: 'song',
        bpm: 60,
        beatsPerBar: 4,
        difficulty: 1,
        voices: [{ ...(instrument === 'piano' && { hand: 'left' as const }), bars }],
      });
    const guitar = song('guitar', 'Em:4');
    const forget = (d: ContentData) => delete d.teaches['guitar-3-1']!.chords;
    expect(errorsAfter((d) => (forget(d), d.charts.push(guitar)))).toContain(
      'Chanson : guitar-song-essai utilise accord Em, pas encore enseigné',
    );
    expect(errorsAfter((d) => d.charts.push(guitar))).not.toContain('guitar-song-essai');
    expect(errorsAfter((d) => d.charts.push({ ...guitar, notes: guitar.notes.slice(1) }))).toContain(
      'non conforme au schéma',
    );
    expect(errorsAfter((d) => d.charts.push(song('piano', 'C3+E3+A3=C:4')))).toContain('hauteurs non conformes');
  });
});
