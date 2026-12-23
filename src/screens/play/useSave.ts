import { useCallback, useState } from 'react';
import { services } from '../../app/services';
import type { Chart, RunResult } from '../../contracts';
import { useApp } from '../store';
import type { SaveState } from './Results';

/** Enregistre une partie hors leçon (chanson, mini-jeu) et dit où l'on en est. */
export function useSave() {
  const [save, setSave] = useState<SaveState>({ status: 'saving' });
  const record = useCallback(async (run: RunResult, played: Chart) => {
    setSave({ status: 'saving' });
    try {
      const reward = await services.progress.recordRun(run, played);
      await useApp.getState().refresh();
      setSave({ status: 'saved', reward });
    } catch {
      setSave({ status: 'error' });
    }
  }, []);
  return { save, record };
}
