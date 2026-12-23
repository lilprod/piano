import type { CreateRenderer } from '../contracts';
import { GuitarRenderer } from './guitar';
import { PianoRenderer } from './piano';

export const createRenderer: CreateRenderer = (instrument, options) =>
  instrument === 'guitar' ? new GuitarRenderer(options) : new PianoRenderer(options);

export { TOKEN_NAMES } from './theme';
