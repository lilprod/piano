import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { services } from '../../app/services';
import type { ChordName } from '../../contracts';
import { Illustration } from './Illustration';

const { content } = services;
const draw = (id: string) => renderToStaticMarkup(<Illustration id={id} />);
/** La mascotte remplace un dessin absent. */
const isMissing = (id: string) => draw(id).includes('mascot');

const cited = new Set(
  (['piano', 'guitar'] as const)
    .flatMap((instrument) => content.worlds(instrument))
    .flatMap((world) => world.lessonIds)
    .flatMap((id) => content.lesson(id)?.steps ?? [])
    .flatMap((step) => (step.kind === 'gesture' ? [step.illustration] : [])),
);

describe('Illustration', () => {
  it('repère un dessin absent', () => {
    expect(isMissing('dessin-inconnu')).toBe(true);
  });

  it('dessine chaque geste cité par une leçon', () => {
    expect(cited.size).toBeGreaterThan(0);
    expect([...cited].filter(isMissing)).toEqual([]);
  });

  it.each(['Em', 'Am', 'C', 'G', 'D'] satisfies ChordName[])('reprend les doigts et les cordes muettes de %s', (name) => {
    const shape = content.chordShape(name)!;
    const svg = draw(`guitar-accord-${name.toLowerCase()}`);
    const pressed = shape.fingers.filter((finger) => finger);
    // Chaque doigt est écrit deux fois : sur le manche et sur la main ; s'y ajoutent les 4 numéros de case.
    expect(svg.match(/<text/g)).toHaveLength(pressed.length * 2 + 4);
    expect(svg.match(/m[\d.]+ 9 10 10m0-10-10 10/g) ?? []).toHaveLength(shape.frets.filter((fret) => fret === null).length);
  });
});
