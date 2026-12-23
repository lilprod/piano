import type { AudioOutput, InputDevice, InputError } from '../contracts';
import type { DetectionMode } from './worklet';
import workletUrl from './worklet?worker&url';

/** Seule l'horloge partagée de la sortie audio est nécessaire. */
export type Clock = Pick<AudioOutput, 'context'>;

export interface Microphone {
  close(): void;
}

export function isMicrophoneSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function' &&
    typeof AudioWorkletNode === 'function'
  );
}

function toInputError(error: unknown): InputError {
  const { name, message } = (error ?? {}) as { name?: string; message?: string };
  const detail = message || name;
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return { code: 'permission-denied', detail };
    case 'NotFoundError':
    case 'OverconstrainedError':
      return { code: 'no-device', detail };
    case 'DeviceLost':
      return { code: 'device-lost', detail };
    case 'NotSupportedError':
      return { code: 'unsupported', detail };
    default:
      return { code: 'unknown', detail };
  }
}

/** Sans autorisation déjà accordée, le navigateur cache les noms et les identifiants. */
export async function listMicrophones(): Promise<InputDevice[]> {
  if (!isMicrophoneSupported()) return [];
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((device) => device.kind === 'audioinput')
      .map((device, i) => ({ id: device.deviceId, label: device.label || `Micro ${i + 1}` }));
  } catch (error) {
    throw toInputError(error);
  }
}

const loadedContexts = new WeakMap<BaseAudioContext, Promise<void>>();

function loadWorklet(context: BaseAudioContext): Promise<void> {
  let loading = loadedContexts.get(context);
  if (!loading) {
    loading = context.audioWorklet.addModule(workletUrl);
    // Un échec ne doit pas condamner les essais suivants.
    loading.catch(() => loadedContexts.delete(context));
    loadedContexts.set(context, loading);
  }
  return loading;
}

interface MicrophoneOptions {
  context: AudioContext;
  mode: DetectionMode;
  deviceId?: string;
  onMessage(message: unknown): void;
  /** Appelé une seule fois ; tout est déjà fermé. */
  onLost(error: InputError): void;
}

/** Ouvre le micro et le relie à l'analyse. Rejette avec une `InputError`. */
export async function openMicrophone(options: MicrophoneOptions): Promise<Microphone> {
  if (!isMicrophoneSupported()) throw { code: 'unsupported' } satisfies InputError;
  const { context, mode, deviceId } = options;
  let stream: MediaStream | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let node: AudioWorkletNode | undefined;
  let opened = false;
  let closed = false;

  function close() {
    if (closed) return;
    closed = true;
    if (node) {
      node.port.onmessage = null;
      node.onprocessorerror = null;
      node.port.postMessage('stop');
      node.disconnect();
    }
    source?.disconnect();
    stream?.getTracks().forEach((track) => track.stop());
  }

  function lose(error: InputError) {
    if (closed) return;
    close();
    // Avant l'ouverture complète, c'est le rejet de la promesse qui prévient l'appelant.
    if (opened) options.onLost(error);
  }

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        // Ces traitements, faits pour la voix, déforment les notes tenues.
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      },
    });
    const track = stream.getAudioTracks()[0];
    if (!track) throw { name: 'NotFoundError' };
    const detail = track.label;
    track.addEventListener('ended', () => lose({ code: 'device-lost', detail }));
    await loadWorklet(context);
    // Débranché pendant le chargement.
    if (closed || track.readyState === 'ended') throw { name: 'DeviceLost', message: detail };

    source = context.createMediaStreamSource(stream);
    node = new AudioWorkletNode(context, 'musiquest-detection', {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      processorOptions: { mode },
    });
    node.port.onmessage = (event: MessageEvent) => options.onMessage(event.data);
    node.onprocessorerror = () => lose({ code: 'unknown', detail: 'Analyse interrompue' });
    source.connect(node);
    // Sortie toujours muette, mais sans elle certains navigateurs n'exécutent pas le nœud.
    node.connect(context.destination);
    if (context.state !== 'running') void context.resume().catch(() => {});
    opened = true;
    return { close };
  } catch (error) {
    close();
    throw toInputError(error);
  }
}
