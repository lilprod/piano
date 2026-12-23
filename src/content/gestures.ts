/** Gestes repris d'une leçon à l'autre : une seule illustration par geste. */
import type { Gesture } from './unit';

export const PULSE: Gesture = {
  text: 'Avant de jouer, tape doucement du pied et compte « 1, 2, 3, 4 », toujours à la même vitesse.',
  illustration: 'compter-pulsation',
  checks: ['Mes coups de pied sont réguliers', 'Je compte à voix haute'],
};

export const FINGER_BREAK: Gesture = {
  text: 'Appuyer fatigue le bout des doigts, c’est normal au début. Pose la guitare, secoue la main et repose-toi une minute. Si tu as mal, arrête pour aujourd’hui.',
  illustration: 'guitar-pause-doigts',
  checks: ['J’ai secoué ma main', 'Mes doigts ne me font pas mal'],
};
