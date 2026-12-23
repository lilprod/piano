import { useEffect, useState } from 'react';
import { services } from '../../app/services';
import type { InputDevice, Instrument } from '../../contracts';
import { fr } from '../../i18n/fr';
import { Art, Button, Icon, Notice } from '../../ui';
import { Tuning } from '../onboarding/Tuning';
import { useApp } from '../store';

/** Le micro n'est demandé qu'au moment où l'élève allume l'accordeur. */
export function TunerTool({ instrument }: { instrument: Instrument }) {
  const [on, setOn] = useState(false);
  const [devices, setDevices] = useState<InputDevice[]>([]);
  const deviceId = useApp((s) => s.devices.mic);
  const supported = services.inputs.mic.isSupported();

  useEffect(() => {
    if (!supported) return;
    let cancelled = false;
    services.inputs.mic
      .listDevices()
      .then((list) => !cancelled && setDevices(list))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [supported, on]);

  if (!supported) {
    return <Notice tone="warning">{fr.onboarding.micUnsupported}</Notice>;
  }

  return (
    <div className="tool">
      {devices.length > 1 && (
        <label className="field">
          <span>{fr.onboarding.device}</span>
          <select value={deviceId ?? devices[0]?.id} onChange={(e) => useApp.getState().setDevice('mic', e.target.value)}>
            {devices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {on ? (
        <div className="tool-tuner">
          <Tuning deviceId={deviceId} strings={instrument === 'guitar'} />
        </div>
      ) : (
        <>
          <Art name="mic" />
          <p>{fr.tools.tunerIntro}</p>
        </>
      )}
      <Button variant={on ? 'default' : 'primary'} onClick={() => setOn(!on)}>
        <Icon name={on ? 'pause' : 'mic'} /> {on ? fr.tools.tunerStop : fr.tools.tunerStart}
      </Button>
      <p className="tool-note">{fr.tools.tunerLimit}</p>
    </div>
  );
}
