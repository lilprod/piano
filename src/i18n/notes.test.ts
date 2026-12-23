import { describe, expect, it } from 'vitest';
import { noteName } from './notes';

describe('noteName', () => {
  it('nomme en do-ré-mi ou en lettres', () => {
    expect(noteName(60)).toBe('Do');
    expect(noteName(64, 'letters')).toBe('E');
    expect(noteName(70)).toBe('La♯');
  });
});
