/** Lecture du catalogue ; le déblocage reste décidé par ProgressStore. */
import { services } from '../app/services';
import type { Instrument, Lesson, Profile } from '../contracts';

export function orderedLessons(instrument: Instrument): Lesson[] {
  return [...services.content.worlds(instrument)]
    .sort((a, b) => a.order - b.order)
    .flatMap((world) => world.lessonIds)
    .flatMap((id) => services.content.lesson(id) ?? []);
}

/** Première leçon ouverte et pas encore réussie. */
export function nextLesson(profile: Profile, lessons: Lesson[]): Lesson | undefined {
  return lessons.find(
    (lesson) => !profile.lessons[lesson.id]?.completedAt && services.progress.isUnlocked(lesson.id),
  );
}
