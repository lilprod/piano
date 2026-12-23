import { services } from '../../app/services';

export type ChoosableSource = 'touch' | 'midi' | 'mic';

/** Entrées proposées à l'élève : l'écran toujours, le reste si le navigateur sait faire. */
export const availableSources = (): ChoosableSource[] =>
  (['touch', 'midi', 'mic'] as const).filter((name) => name === 'touch' || services.inputs[name].isSupported());
