import { expect, it } from 'vitest';
import { createContentCatalog } from '../../content';
import { mixesChordsAndMelody } from './chords';

it('le conseil sur le micro ne vise que les accords joués sous une mélodie', () => {
  const content = createContentCatalog();
  const mixes = (id: string) => mixesChordsAndMelody(content.chart(id)!);
  expect(mixes('piano-6-5-ex1')).toBe(true);
  expect(mixes('piano-6-1-ex1')).toBe(false);
  expect(mixes('piano-5-2-ex1')).toBe(false);
  expect(mixes('guitar-4-5-ex1')).toBe(false);
});
