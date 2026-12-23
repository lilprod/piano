import type {
  AudioOutput,
  InputAdapter,
  InputError,
  InputSource,
  LatencyCalibrator,
} from '../contracts';
import {
  CLICK_INTERVAL,
  COUNTED_CLICKS,
  estimateLatency,
  LATEST,
  LEAD_IN_CLICKS,
} from './latency';
import { openMicrophone } from './microphone';
import type { AttacksMessage } from './worklet';

export interface CalibratorOptions {
  audio: AudioOutput;
  /** Fonction, car les adaptateurs sont créés après le calibrateur, dont ils lisent la latence. */
  inputs: () => Partial<Record<InputSource, InputAdapter>>;
}

/**
 * Échecs propres à la mesure : `code` vaut « unknown » et `detail` prend l'une de ces valeurs.
 * silent : trop peu de frappes entendues ; unstable : frappes trop irrégulières.
 */
export type CalibrationFailure =
  | 'calibration-silent'
  | 'calibration-unstable'
  | 'calibration-cancelled';

export interface MusiQuestCalibrator extends LatencyCalibrator {
  /** Interrompt la mesure en cours, qui rejette ; à appeler en quittant l'écran. */
  cancel(): void;
}

/** Les clics sont programmés ce temps à l'avance sur l'horloge audio. */
const LOOKAHEAD = 0.15;
const TICK_MS = 25;

const failure = (detail: CalibrationFailure): InputError => ({ code: 'unknown', detail });

/**
 * Mesure de la latence : une série de clics, et l'élève qui frappe en même temps.
 * Au micro, il n'a rien à faire si le son sort d'une enceinte : le micro entend les clics
 * eux-mêmes. Avec un casque, il joue une note à chaque clic. Les deux donnent la même valeur,
 * qui comprend la latence de sortie.
 */
export function createLatencyCalibrator(options?: CalibratorOptions): MusiQuestCalibrator {
  const latencies = new Map<InputSource, number>();
  const get = (source: InputSource) => latencies.get(source) ?? 0;
  let abort: ((error: InputError) => void) | undefined;

  /** Écoute les frappes. Renvoie la fonction qui ferme tout. */
  async function listen(
    { audio, inputs }: CalibratorOptions,
    source: InputSource,
    deviceId: string | undefined,
    onTap: (time: number) => void,
    onLost: (error: InputError) => void,
  ): Promise<() => void> {
    if (source === 'mic') {
      const microphone = await openMicrophone({
        context: audio.context,
        mode: 'attacks',
        deviceId,
        onMessage: (message) => (message as AttacksMessage).forEach(onTap),
        onLost,
      });
      return microphone.close;
    }
    const input = inputs()[source];
    if (!input?.isSupported()) throw { code: 'unsupported' } satisfies InputError;
    const unsubscribe = input.subscribe((event) => {
      // L'adaptateur a déjà retranché la latence connue : on la remet.
      if (event.type === 'on') onTap(event.time + get(source) / 1000);
    });
    const unwatch = input.onError(onLost);
    const close = () => {
      unsubscribe();
      unwatch();
      // L'entrée tactile est active dès sa création : la couper priverait les autres écrans.
      if (source !== 'touch') input.stop();
    };
    try {
      await input.start(deviceId);
    } catch (error) {
      close();
      throw error;
    }
    return close;
  }

  /** Joue les clics et résout avec leurs instants, une fois le dernier délai de frappe passé. */
  function playClicks(audio: AudioOutput, isActive: () => boolean): Promise<number[]> {
    const { context } = audio;
    const first = context.currentTime + 0.5;
    const total = LEAD_IN_CLICKS + COUNTED_CLICKS;
    const counted: number[] = [];
    let next = 0;
    return new Promise((resolve) => {
      const timer = setInterval(() => {
        const now = context.currentTime;
        while (isActive() && next < total && first + next * CLICK_INTERVAL < now + LOOKAHEAD) {
          const time = first + next * CLICK_INTERVAL;
          // Minuteur ralenti : un clic en retard sonnerait au mauvais moment, on le saute.
          if (time > now) {
            audio.click(next % 4 === 0, time);
            if (next >= LEAD_IN_CLICKS) counted.push(time);
          }
          next++;
        }
        if (isActive() && now < first + (total - 1) * CLICK_INTERVAL + LATEST) return;
        clearInterval(timer);
        resolve(counted);
      }, TICK_MS);
    });
  }

  return {
    get,

    set(source, latencyMs) {
      latencies.set(source, Number.isFinite(latencyMs) ? latencyMs : 0);
    },

    cancel() {
      abort?.(failure('calibration-cancelled'));
    },

    async measure(source, deviceId) {
      if (!options) throw { code: 'unsupported' } satisfies InputError;
      abort?.(failure('calibration-cancelled'));
      const taps: number[] = [];
      let active = true;
      let close: (() => void) | undefined;

      const aborted = new Promise<never>((_, reject) => {
        abort = (error) => {
          active = false;
          reject(error);
        };
      });
      const mine = abort;
      const run = async () => {
        await options.audio.unlock();
        if (!active) return [];
        const opened = await listen(options, source, deviceId, (time) => taps.push(time), mine!);
        // Annulé pendant l'ouverture : personne d'autre ne fermera.
        if (active) close = opened;
        else opened();
        return playClicks(options.audio, () => active);
      };

      try {
        const clicks = await Promise.race([run(), aborted]);
        const result = estimateLatency(clicks, taps);
        if ('failure' in result) throw failure(result.failure);
        return result.latencyMs;
      } finally {
        active = false;
        close?.();
        if (abort === mine) abort = undefined;
      }
    },
  };
}
