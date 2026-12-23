import { useMemo, useState } from 'react';
import type { AidLevel, Chart, RunResult } from '../../contracts';
import { fr } from '../../i18n/fr';
import { Button, LinkButton, Scene } from '../../ui';
import { GameHead } from '../play/GameHead';
import { PlayStage } from '../play/PlayStage';
import { PracticeEnd } from '../play/PracticeEnd';
import { Results } from '../play/Results';
import { MIN_SPEED, slowed } from '../play/speed';
import { useSave } from '../play/useSave';
import { barCount, earnsStars, loopBeats } from './logic';

const AIDS: AidLevel[] = ['full', 'partial', 'score', 'memory'];

/** Un morceau avec ses réglages d'entraînement : attente, tempo, aide et boucle. */
export function Practice({
  chart,
  back,
  backLabel = fr.songs.back,
}: {
  chart: Chart;
  back: string;
  backLabel?: string;
}) {
  const bars = barCount(chart);
  const [mode, setMode] = useState<'flow' | 'wait'>('flow');
  const [speed, setSpeed] = useState(1);
  const [aid, setAid] = useState<AidLevel>('full');
  const [looping, setLooping] = useState(false);
  const [fromBar, setFromBar] = useState(1);
  const [toBar, setToBar] = useState(Math.min(2, bars));
  const [playing, setPlaying] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [end, setEnd] = useState<{ run: RunResult; stars: boolean } | null>(null);
  const { save, record } = useSave();

  const loop = useMemo(
    () => (looping ? loopBeats(chart.beatsPerBar, fromBar, toBar) : undefined),
    [looping, chart.beatsPerBar, fromBar, toBar],
  );

  const restart = (nextSpeed = speed) => {
    setSpeed(nextSpeed);
    setEnd(null);
    setPlaying(false);
    setAttempt((n) => n + 1);
  };

  const finish = (run: RunResult) => {
    const stars = earnsStars({ mode, speed, loop });
    setEnd({ run, stars });
    // Toute partie finie compte pour la série et la révision.
    void record(run, chart);
  };

  const barSelect = (label: string, value: number, change: (bar: number) => void) => (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(e) => change(Number(e.target.value))}>
        {Array.from({ length: bars }, (_, i) => (
          <option key={i} value={i + 1}>
            {i + 1}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      {end && <Scene />}
      <GameHead title={chart.title} back={back} />

      {!end && !playing && (
        <div className="practice-options" role="group" aria-label={fr.songs.options}>
          <label className="field">
            <span>{fr.songs.mode}</span>
            <select value={mode} onChange={(e) => setMode(e.target.value as 'flow' | 'wait')}>
              <option value="flow">{fr.songs.modeFlow}</option>
              <option value="wait">{fr.songs.modeWait}</option>
            </select>
          </label>
          <label className="field">
            <span>{fr.songs.tempo}</span>
            <input
              className="slider"
              type="range"
              min={MIN_SPEED * 100}
              max={100}
              step={5}
              value={Math.round(speed * 100)}
              onChange={(e) => setSpeed(Number(e.target.value) / 100)}
            />
            <output>{fr.songs.tempoValue(Math.round(speed * 100))}</output>
          </label>
          <label className="field">
            <span>{fr.songs.aid}</span>
            <select value={aid} onChange={(e) => setAid(e.target.value as AidLevel)}>
              {AIDS.map((level) => (
                <option key={level} value={level}>
                  {fr.songs.aids[level]}
                </option>
              ))}
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={looping} onChange={(e) => setLooping(e.target.checked)} />
            {fr.songs.loop}
          </label>
          {looping && (
            <>
              {barSelect(fr.songs.from, fromBar, (bar) => {
                setFromBar(bar);
                setToBar((to) => Math.max(to, bar));
              })}
              {barSelect(fr.songs.to, toBar, (bar) => {
                setToBar(bar);
                setFromBar((from) => Math.min(from, bar));
              })}
            </>
          )}
        </div>
      )}

      {!end && (
        <PlayStage
          key={attempt}
          chart={chart}
          mode={mode}
          speed={speed}
          aid={aid}
          loop={loop}
          onFinish={finish}
          onPlayingChange={setPlaying}
        />
      )}

      {end && !end.stars && (
        <PracticeEnd result={end.run} note={fr.songs.noStars}>
          {save.status === 'error' && (
            <Button onClick={() => void record(end.run, chart)}>{fr.results.saveError + ' ' + fr.common.retry}</Button>
          )}
          <Button variant="primary" onClick={() => restart()} autoFocus>
            {fr.practice.again}
          </Button>
          {speed > MIN_SPEED && <Button onClick={() => restart(slowed(speed))}>{fr.practice.slower}</Button>}
          <LinkButton href={back} variant="quiet">
            {backLabel}
          </LinkButton>
        </PracticeEnd>
      )}

      {end?.stars && (
        <Results
          result={end.run}
          save={save}
          onRetrySave={() => void record(end.run, chart)}
          onReplay={() => restart()}
          onSlower={end.run.stars < 2 ? () => restart(slowed(speed)) : undefined}
          replayLabel={fr.songs.replay}
          exit={{ href: back, label: backLabel }}
        />
      )}
    </>
  );
}
