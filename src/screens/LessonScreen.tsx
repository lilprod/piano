import { useCallback, useEffect, useRef, useState } from 'react';
import { navigate, type ScreenProps } from '../app/router';
import { services } from '../app/services';
import type { Chart, Lesson, LessonStep, RunResult } from '../contracts';
import { fr } from '../i18n/fr';
import { Button, Icon, LinkButton, Loading, Mascot, Scene, StateMessage, StepKeys } from '../ui';
import { isVirtual } from './inputs';
import { nextLesson, orderedLessons } from './lessons';
import { ExploreStage } from './play/ExploreStage';
import { Illustration } from './play/Illustration';
import { PlayStage } from './play/PlayStage';
import { Results, type SaveState } from './play/Results';
import { useApp } from './store';
import './screens.css';

const MIN_SPEED = 0.5;
const slowed = (speed: number) => Math.max(MIN_SPEED, Math.round((speed - 0.15) * 100) / 100);

function stepTitle(step: LessonStep, lesson: Lesson): string {
  if (step.kind === 'practice') return step.mode === 'wait' ? fr.lesson.practiceWait : fr.lesson.practiceFlow;
  if (step.kind === 'challenge') return lesson.isConcert ? fr.lesson.concert : fr.lesson.challenge;
  return fr.lesson[step.kind];
}

function Player({ lesson }: { lesson: Lesson }) {
  const source = useApp((s) => s.settings?.preferredSource) ?? 'touch';
  // Les gestes supposent un vrai instrument. La liste est figée à l'ouverture de la leçon.
  const [steps] = useState(() => lesson.steps.filter((step) => step.kind !== 'gesture' || !isVirtual(source)));
  const [index, setIndex] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [speed, setSpeed] = useState<number | null>(null);
  const [checked, setChecked] = useState<ReadonlySet<number>>(new Set());
  const [practice, setPractice] = useState<RunResult | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [save, setSave] = useState<SaveState>({ status: 'saving' });
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const step = steps[index];
  const chart: Chart | undefined =
    step?.kind === 'practice' || step?.kind === 'challenge' ? services.content.chart(step.chartId) : undefined;

  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [index]);

  const restart = (nextSpeed: number | null) => {
    setSpeed(nextSpeed);
    setPractice(null);
    setResult(null);
    setAttempt((n) => n + 1);
  };

  const advance = () => {
    moved.current = true;
    setSpeed(null);
    setChecked(new Set());
    setPractice(null);
    setIndex((n) => Math.min(n + 1, steps.length - 1));
  };

  const record = useCallback(
    async (run: RunResult, played: Chart) => {
      setSave({ status: 'saving' });
      try {
        const reward = await services.progress.recordRun(run, played, lesson.id);
        await useApp.getState().refresh();
        setSave({ status: 'saved', reward });
      } catch {
        setSave({ status: 'error' });
      }
    },
    [lesson.id],
  );

  if (!step) return null;

  const playable = step.kind === 'practice' || step.kind === 'challenge';
  const currentSpeed = speed ?? (step.kind === 'practice' ? step.speed : 1);
  const lessons = orderedLessons(lesson.instrument);
  const following = lessons[lessons.findIndex((item) => item.id === lesson.id) + 1];

  const finish = (run: RunResult) => {
    // Étoiles et enregistrement : seulement le défi joué à vitesse normale.
    if (step.kind === 'challenge' && currentSpeed === 1 && chart) {
      setResult(run);
      void record(run, chart);
    } else {
      setPractice(run);
    }
  };

  return (
    <>
      {(result || practice) && <Scene />}
      <header className="lesson-head">
        <LinkButton href="#/" variant="quiet">
          <Icon name="close" /> <span className="btn-text">{fr.lesson.quit}</span>
        </LinkButton>
        <h1>{lesson.title}</h1>
        <div className="progress">
          <span>{fr.lesson.stepOf(index + 1, steps.length)}</span>
          <StepKeys current={index + 1} total={steps.length} />
        </div>
      </header>

      <div className={result || practice ? 'visually-hidden' : 'step-head'}>
        <h2 ref={heading} tabIndex={-1}>
          {stepTitle(step, lesson)}
        </h2>
        {step.kind === 'explain' && index === 0 && (
          <p>
            <strong>{fr.lesson.goal} :</strong> {lesson.goal}
          </p>
        )}
        {playable && chart && (
          <p>{step.kind === 'practice' && step.mode === 'wait' ? fr.lesson.waitHint : fr.lesson.flowHint}</p>
        )}
      </div>

      {step.kind === 'explain' && (
        <>
          <div className="speech">
            <Mascot />
            <p className="bubble">{step.text}</p>
          </div>
          {step.highlight && step.highlight.length > 0 && (
            <ExploreStage instrument={lesson.instrument} highlight={step.highlight} source={source} />
          )}
          <div className="actions actions-end">
            <Button key={index} variant="primary" onClick={advance} autoFocus={index === 0}>
              {fr.common.continue}
            </Button>
          </div>
        </>
      )}

      {step.kind === 'gesture' && (
        <div className="panel gesture">
          <Illustration id={step.illustration} />
          <div>
            <p>{step.text}</p>
            <fieldset>
              <legend>{fr.lesson.checkHint}</legend>
              {step.checks.map((check, i) => (
                <label className="check" key={check}>
                  <input
                    type="checkbox"
                    checked={checked.has(i)}
                    onChange={() => {
                      const next = new Set(checked);
                      if (!next.delete(i)) next.add(i);
                      setChecked(next);
                    }}
                  />
                  {check}
                </label>
              ))}
            </fieldset>
            <div className="actions">
              <Button variant="primary" onClick={advance}>
                {fr.common.continue}
              </Button>
            </div>
          </div>
        </div>
      )}

      {playable && !chart && (
        <StateMessage title={fr.lesson.missingChart} text={fr.lesson.missingChartText} alert>
          <Button onClick={advance}>{fr.stage.skipStep}</Button>
          <LinkButton href="#/">{fr.common.home}</LinkButton>
        </StateMessage>
      )}

      {playable && chart && !result && !practice && (
        <PlayStage
          key={`${index}-${attempt}`}
          chart={chart}
          mode={step.kind === 'practice' ? step.mode : 'flow'}
          speed={currentSpeed}
          aid={step.kind === 'challenge' ? step.aid : 'full'}
          onFinish={finish}
          onSkip={step.kind === 'practice' ? advance : undefined}
        />
      )}

      {practice && (
        <div className="state">
          <Mascot mood={practice.stars > 0 ? 'happy' : 'cheer'} />
          <div role="status">
            <p className="display">{practice.stars > 0 ? fr.practice.great : fr.practice.almost}</p>
            <p className="lead">
              {fr.practice.text(Math.round(practice.accuracy * 100))}{' '}
              {step.kind === 'challenge' && fr.practice.noStars}
            </p>
          </div>
          <div className="actions">
            {step.kind === 'challenge' ? (
              <Button variant="primary" onClick={() => restart(null)} autoFocus>
                {fr.practice.challenge}
              </Button>
            ) : (
              <Button variant="primary" onClick={advance} autoFocus>
                {fr.common.continue}
              </Button>
            )}
            <Button onClick={() => restart(speed)}>{fr.practice.again}</Button>
            {currentSpeed > MIN_SPEED && (
              <Button onClick={() => restart(slowed(currentSpeed))}>{fr.practice.slower}</Button>
            )}
          </div>
        </div>
      )}

      {result && chart && (
        <Results
          result={result}
          save={save}
          onRetrySave={() => void record(result, chart)}
          onReplay={() => restart(null)}
          onSlower={result.stars < 2 && currentSpeed > MIN_SPEED ? () => restart(slowed(currentSpeed)) : undefined}
          onNext={
            save.status === 'saved' && following && services.progress.isUnlocked(following.id)
              ? () => navigate('lesson', following.id)
              : undefined
          }
        />
      )}
    </>
  );
}

/** #/lecon/<id> ; sans identifiant, la prochaine leçon à jouer. */
export default function LessonScreen({ param }: ScreenProps) {
  const profile = useApp((s) => s.profile);
  const status = useApp((s) => s.status);
  const load = useApp((s) => s.load);
  // Décidé à l'ouverture : réussir la leçon ne doit pas la remplacer sous les yeux de l'élève.
  const [chosen, setChosen] = useState(param);
  if (!chosen && profile) {
    const lessons = orderedLessons(profile.instrument);
    const first = (nextLesson(profile, lessons) ?? lessons[0])?.id;
    if (first) setChosen(first);
  }
  const lesson = chosen ? services.content.lesson(chosen) : undefined;

  return (
    <main id="contenu" tabIndex={-1} className="page page-lesson">
      {status === 'error' ? (
        <StateMessage level={1} alert title={fr.loadError.title} text={fr.loadError.text}>
          <Button variant="primary" onClick={() => void load()}>
            {fr.common.retry}
          </Button>
        </StateMessage>
      ) : status === 'loading' && !profile ? (
        <>
          <h1 className="visually-hidden">{fr.common.loading}</h1>
          <Loading />
        </>
      ) : !lesson ? (
        <StateMessage level={1} title={fr.lesson.notFoundTitle} text={fr.lesson.notFoundText}>
          <LinkButton href="#/" variant="primary">
            {fr.common.home}
          </LinkButton>
        </StateMessage>
      ) : !services.progress.isUnlocked(lesson.id) ? (
        <StateMessage level={1} title={fr.lesson.lockedTitle} text={fr.lesson.lockedText}>
          <LinkButton href="#/" variant="primary">
            {fr.common.home}
          </LinkButton>
        </StateMessage>
      ) : (
        <Player key={lesson.id} lesson={lesson} />
      )}
    </main>
  );
}
