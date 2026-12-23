import { href, type ScreenProps } from '../app/router';
import { services } from '../app/services';
import type { Lesson, Profile, World } from '../contracts';
import { fr } from '../i18n/fr';
import { Icon, LinkButton, Mascot, Stars, StateMessage } from '../ui';
import { Lock } from './common/glyphs';
import { ProfileGate } from './common/ProfileGate';
import { nextLesson, orderedLessons } from './lessons';
import './screens.css';
import './adventure.css';

/** Nombre de lumières prévues dans adventure.css, une par monde. */
const LIGHTS = 6;

function LessonKey({
  lesson,
  number,
  profile,
  current,
}: {
  lesson: Lesson;
  number: number;
  profile: Profile;
  current: boolean;
}) {
  const progress = profile.lessons[lesson.id];
  const done = Boolean(progress?.completedAt);
  const open = services.progress.isUnlocked(lesson.id);
  const state = !open ? 'locked' : current ? 'current' : done ? 'done' : 'open';
  const rows = (['virtual', 'real'] as const).filter((context) => (progress?.stars[context] ?? 0) > 0);

  const content = (
    <>
      <span className="pad-number">{lesson.isConcert ? fr.adventure.concert : fr.adventure.lesson(number)}</span>
      <span className="pad-title">{lesson.title}</span>
      <span className="pad-state">
        {state === 'locked' && <Lock />}
        {state === 'done' && rows.length === 0 && <Icon name="check" />}
        {state === 'current' && <Icon name="play" />}
        {(state !== 'done' || rows.length === 0) && fr.adventure[state]}
        {rows.map((context) => (
          <span className="pad-stars" key={context}>
            <Icon name={context === 'real' ? lesson.instrument : 'screen'} />
            <span className="visually-hidden">
              {context === 'real' ? fr.adventure.onInstrument : fr.adventure.onScreen}
            </span>
            <Stars count={progress!.stars[context]} />
          </span>
        ))}
      </span>
    </>
  );
  const className = `pad pad-${state}${lesson.isConcert ? ' pad-concert' : ''}`;

  return (
    <li>
      {current && <Mascot mood="cheer" />}
      {open ? (
        <a className={className} href={href('lesson', lesson.id)} aria-current={current ? 'step' : undefined}>
          {content}
        </a>
      ) : (
        <span className={className}>{content}</span>
      )}
    </li>
  );
}

/** Les badges communs et ceux des mondes de cet instrument. */
function Badges({ ids, worlds }: { ids: string[]; worlds: World[] }) {
  const names = ids.flatMap((id) => {
    if (id === 'first-melody') return [{ id, name: fr.adventure.badge.firstMelody }];
    if (id === 'streak-7') return [{ id, name: fr.adventure.badge.streak7 }];
    const concert = worlds.find((world) => id === `concert-${world.id}`);
    if (concert) return [{ id, name: fr.adventure.badge.concert(concert.title) }];
    const stars = worlds.find((world) => id === `three-stars-${world.id}`);
    return stars ? [{ id, name: fr.adventure.badge.threeStars(stars.title) }] : [];
  });
  return (
    <section className="badges" aria-labelledby="badges-title">
      <h3 id="badges-title">{fr.adventure.badges}</h3>
      {names.length === 0 ? (
        <p>{fr.adventure.noBadge}</p>
      ) : (
        <ul>
          {names.map((badge) => (
            <li key={badge.id}>
              <Icon name="check" /> {badge.name}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Map({ profile, param }: { profile: Profile; param?: string }) {
  const worlds = [...services.content.worlds(profile.instrument)].sort((a, b) => a.order - b.order);
  const next = nextLesson(profile, orderedLessons(profile.instrument));
  const world: World | undefined =
    worlds.find((item) => item.id === param) ?? worlds.find((item) => item.id === next?.worldId) ?? worlds[0];

  if (!world) {
    return (
      <StateMessage level={1} title={fr.adventure.emptyTitle} text={fr.adventure.emptyText}>
        <LinkButton href="#/" variant="primary">
          {fr.common.home}
        </LinkButton>
      </StateMessage>
    );
  }

  const lessons = world.lessonIds.flatMap((id) => services.content.lesson(id) ?? []);
  const index = worlds.indexOf(world);

  return (
    <div className={`adventure world-${(index % LIGHTS) + 1}`}>
      <h1>
        {fr.adventure.title} · {fr.instrument[profile.instrument]}
      </h1>
      <nav className="worlds" aria-label={fr.adventure.worlds}>
        {worlds.map((item, i) => (
          <a key={item.id} href={href('adventure', item.id)} aria-current={item === world ? 'page' : undefined}>
            {fr.adventure.world(i + 1)}
          </a>
        ))}
      </nav>
      <h2>{world.title}</h2>
      <ol className="ladder">
        {lessons.map((lesson, i) => (
          <LessonKey key={lesson.id} lesson={lesson} number={i + 1} profile={profile} current={lesson.id === next?.id} />
        ))}
      </ol>
      {lessons.some((lesson) => lesson.isConcert) && <p className="adventure-hint">{fr.adventure.concertHint}</p>}
      <Badges ids={profile.badges} worlds={worlds} />
    </div>
  );
}

export default function AdventureScreen({ param }: ScreenProps) {
  return <ProfileGate>{(profile) => <Map profile={profile} param={param} />}</ProfileGate>;
}
