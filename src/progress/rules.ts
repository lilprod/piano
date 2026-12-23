/** Règles de progression : fonctions pures, la date est toujours fournie en paramètre. */
import type { ContentCatalog, Instrument, Lesson, Profile, RunResult, World } from '../contracts';

export type Stars = 0 | 1 | 2 | 3;
export type Streak = Profile['streak'];
type Lessons = Profile['lessons'];

const DAY_MS = 86_400_000;
const INSTRUMENTS: Instrument[] = ['piano', 'guitar'];

/** Date locale « AAAA-MM-JJ », dans le fuseau actuel de l'appareil. */
export function localDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Numéro de jour calendaire : insensible aux changements d'heure et de fuseau. */
function dayNumber(day: string): number {
  const [year, month, date] = day.split('-').map(Number);
  return Date.UTC(year, month - 1, date) / DAY_MS;
}

function dayFromNumber(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

/** La semaine commence le lundi ; elle est désignée par la date de ce lundi. */
export function weekOf(day: string): string {
  const n = dayNumber(day);
  // Le jour 0 (1er janvier 1970) était un jeudi.
  return dayFromNumber(n - ((((n + 3) % 7) + 7) % 7));
}

/** Semaine du joker si un seul jour a été manqué et que le joker de sa semaine est libre. */
function jokerFor(streak: Streak, today: string): string | null {
  if (!streak.lastDay || dayNumber(today) - dayNumber(streak.lastDay) !== 2) return null;
  const week = weekOf(dayFromNumber(dayNumber(today) - 1));
  return week === streak.jokerUsedWeek ? null : week;
}

/** Série après une partie jouée le jour `today`. */
export function advanceStreak(streak: Streak, today: string): Streak {
  if (!streak.lastDay) return { ...streak, days: 1, lastDay: today };
  const gap = dayNumber(today) - dayNumber(streak.lastDay);
  // Même jour, ou date revenue en arrière (voyage vers l'ouest) : rien ne change.
  if (gap <= 0) return streak;
  if (gap === 1) return { ...streak, days: streak.days + 1, lastDay: today };
  const week = jokerFor(streak, today);
  if (week) return { days: streak.days + 1, lastDay: today, jokerUsedWeek: week };
  return { ...streak, days: 1, lastDay: today };
}

/** Série à afficher le jour `today`, sans consommer le joker : 0 si elle est rompue. */
export function visibleStreak(streak: Streak, today: string): Streak {
  if (!streak.lastDay) return streak;
  const alive = dayNumber(today) - dayNumber(streak.lastDay) <= 1 || jokerFor(streak, today) !== null;
  return alive ? streak : { ...streak, days: 0 };
}

export function xpFor(accuracy: number, firstSuccess: boolean): number {
  return Math.round(100 * accuracy) + (firstSuccess ? 50 : 0);
}

/** Niveau n atteint à 100 × n × (n − 1) XP. */
export function levelFor(xp: number): number {
  return Math.floor((1 + Math.sqrt(1 + Math.max(0, xp) / 25)) / 2);
}

export function isLessonUnlocked(content: ContentCatalog, lessons: Lessons, id: string): boolean {
  const lesson = content.lesson(id);
  if (!lesson) return false;
  // Une leçon déjà réussie reste ouverte, même si ses prérequis changent avec le contenu.
  return Boolean(lessons[id]?.completedAt) || lesson.requires.every((r) => lessons[r]?.completedAt);
}

function unlockedIds(content: ContentCatalog, lessons: Lessons): string[] {
  return INSTRUMENTS.flatMap((i) => content.worlds(i))
    .flatMap((world) => world.lessonIds)
    .filter((id) => isLessonUnlocked(content, lessons, id));
}

function worldLessons(content: ContentCatalog, world: World): Lesson[] {
  return world.lessonIds.flatMap((id) => content.lesson(id) ?? []);
}

export const BADGES = {
  firstMelody: 'first-melody',
  streak7: 'streak-7',
  concert: (worldId: string) => `concert-${worldId}`,
  threeStars: (worldId: string) => `three-stars-${worldId}`,
};

function earnedBadges(content: ContentCatalog, profile: Profile, result: RunResult): string[] {
  const earned: string[] = [];
  if (result.stars >= 1 && result.mode === 'flow') earned.push(BADGES.firstMelody);
  if (profile.streak.days >= 7) earned.push(BADGES.streak7);
  for (const world of INSTRUMENTS.flatMap((i) => content.worlds(i))) {
    const lessons = worldLessons(content, world);
    // Concert : vrai instrument seulement.
    if (lessons.some((l) => l.isConcert && (profile.lessons[l.id]?.stars.real ?? 0) >= 1)) {
      earned.push(BADGES.concert(world.id));
    }
    const threeStars = (l: Lesson) => {
      const stars = profile.lessons[l.id]?.stars;
      return stars !== undefined && Math.max(stars.virtual, stars.real) === 3;
    };
    if (lessons.length > 0 && lessons.length === world.lessonIds.length && lessons.every(threeStars)) {
      earned.push(BADGES.threeStars(world.id));
    }
  }
  return earned.filter((badge) => !profile.badges.includes(badge));
}

/** Applique une partie terminée au profil, sans le modifier. `now` est l'instant de la partie. */
export function applyRun(
  content: ContentCatalog,
  profile: Profile,
  result: RunResult,
  lessonId: string | undefined,
  now: Date,
) {
  const accuracy = Number.isFinite(result.accuracy) ? Math.min(1, Math.max(0, result.accuracy)) : 0;
  const lessons = { ...profile.lessons };
  let firstSuccess = false;
  if (lessonId !== undefined) {
    const previous = lessons[lessonId] ?? { lessonId, stars: { virtual: 0, real: 0 } };
    const stars = { ...previous.stars };
    stars[result.context] = Math.max(stars[result.context], result.stars) as Stars;
    firstSuccess = !previous.completedAt && result.stars >= 1;
    lessons[lessonId] = {
      ...previous,
      stars,
      ...(firstSuccess ? { completedAt: now.toISOString() } : {}),
    };
  }
  // Chanson : seules les étoiles sont gardées, en flux et à vitesse normale.
  const isSong = content.chart(result.chartId)?.kind === 'song';
  if (lessonId === undefined && isSong && result.mode === 'flow' && result.speed === 1) {
    const id = result.chartId;
    const stars = { ...(lessons[id]?.stars ?? { virtual: 0, real: 0 }) };
    stars[result.context] = Math.max(stars[result.context], result.stars) as Stars;
    lessons[id] = { lessonId: id, stars };
  }
  const xpGained = xpFor(accuracy, firstSuccess);
  const xp = profile.xp + xpGained;
  const next: Profile = {
    ...profile,
    xp,
    level: levelFor(xp),
    streak: advanceStreak(profile.streak, localDay(now)),
    lessons,
  };
  const newBadges = earnedBadges(content, next, result);
  next.badges = [...next.badges, ...newBadges];
  const before = new Set(unlockedIds(content, profile.lessons));
  const unlockedLessonIds = unlockedIds(content, lessons).filter((id) => !before.has(id));
  return { profile: next, reward: { xpGained, newBadges, unlockedLessonIds } };
}
