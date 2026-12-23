import { useEffect, useRef, useState } from 'react';
import { services } from '../../app/services';
import { fr } from '../../i18n/fr';
import { Button, Icon, Mascot } from '../../ui';

const MIN = 40;
const MAX = 208;

/** Tic bat la mesure : son balancier change de côté à chaque temps. */
export function MetronomeTool() {
  const [bpm, setBpm] = useState(80);
  const [perBar, setPerBar] = useState(4);
  const [on, setOn] = useState(false);
  const tic = useRef<HTMLDivElement>(null);
  const dots = useRef<HTMLDivElement>(null);
  const tempo = useRef(bpm);

  useEffect(() => {
    tempo.current = bpm;
    services.metronome.setTempo(bpm);
  }, [bpm]);

  useEffect(() => {
    if (!on) return;
    const timers = new Set<number>();
    const stage = tic.current;
    const lights = dots.current;
    let side = false;
    const off = services.metronome.onBeat((beat, time) => {
      // Le temps est annoncé un peu à l'avance : l'image attend le son.
      const delay = Math.max(0, (time - services.audio.context.currentTime) * 1000);
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        side = !side;
        if (stage) stage.dataset.side = side ? 'left' : 'right';
        Array.from(lights?.children ?? []).forEach((dot, i) => dot.classList.toggle('beat-on', i === beat));
      }, delay);
      timers.add(timer);
    });
    services.metronome.start(tempo.current, perBar);
    return () => {
      off();
      services.metronome.stop();
      timers.forEach((timer) => window.clearTimeout(timer));
      delete stage?.dataset.side;
      Array.from(lights?.children ?? []).forEach((dot) => dot.classList.remove('beat-on'));
    };
  }, [on, perBar]);

  const toggle = async () => {
    if (!on) await services.audio.unlock();
    setOn(!on);
  };

  return (
    <div className="tool">
      <div className="metro-tic" ref={tic}>
        <Mascot />
      </div>
      <div className="beats" ref={dots} role="img" aria-label={fr.tools.beats}>
        {Array.from({ length: perBar }, (_, i) => (
          <span key={i} className={i === 0 ? 'beat beat-first' : 'beat'} />
        ))}
      </div>
      <p className="tuner-note">{bpm}</p>
      <label className="tool-field">
        <span>{fr.tools.tempo}</span>
        <input
          className="slider"
          type="range"
          min={MIN}
          max={MAX}
          value={bpm}
          aria-valuetext={fr.tools.bpm(bpm)}
          onChange={(e) => setBpm(Number(e.target.value))}
        />
      </label>
      <label className="field">
        <span>{fr.tools.perBar}</span>
        <select value={perBar} onChange={(e) => setPerBar(Number(e.target.value))}>
          {[2, 3, 4, 6].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <Button variant="primary" onClick={() => void toggle()}>
        <Icon name={on ? 'pause' : 'play'} /> {on ? fr.tools.stop : fr.tools.start}
      </Button>
    </div>
  );
}
