import { JINGLE_CHORUS, JINGLE_HARMONY, JOIE_BRIDGE_START, JOIE_END, JOIE_THEME, JOY, MAMAN_A, MAMAN_B } from '../melodies';
import { ORIGINS } from '../origins';
import { left, right, triads } from '../unit';
import { joyRight } from '../lessons/piano-5';
import { song } from './song';

/** En fa majeur, pour que la partie du milieu reste entre do4 et la4. */
const CLAIR_F = 'F4/1 F4/1 F4/1 G4/2 | A4:2/3 G4:2/2 | F4/1 A4/3 G4/2 G4/2 | F4:4/1';
const CLAIR_F_MIDDLE = 'G4/5 G4/5 G4/5 G4/5 | D4:2/2 D4:2/2 | G4/5 F4/4 E4/3 D4/2 | C4:4/1';

const JACQUES_A = 'C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2';
const JACQUES_BELLS = 'G4:0.5/4 A4:0.5/5 G4:0.5/4 F4:0.5/3 E4/2 C4/1';

const REST_2 = 'r:4 | r:4';

export const pianoSongs = [
  song('piano', 'au-clair-de-la-lune', 'Au clair de la lune', ORIGINS.clair, { bpm: 80, difficulty: 1 }, [
    right(`${CLAIR_F} | ${CLAIR_F} | ${CLAIR_F_MIDDLE} | ${CLAIR_F}`),
  ]),
  song('piano', 'frere-jacques', 'Frère Jacques', ORIGINS.jacques, { bpm: 92, difficulty: 2 }, [
    right(`${JACQUES_A} | ${JACQUES_BELLS} | ${JACQUES_BELLS} | C4 r C4:2 | C4 r C4:2`),
    left(`${REST_2} | ${REST_2} | ${REST_2} | r G3 r:2 | r G3 r:2`),
  ]),
  song('piano', 'hymne-a-la-joie', 'Hymne à la joie', ORIGINS.joie, { bpm: 96, difficulty: 3 }, [
    right(`${JOIE_THEME} | ${JOIE_BRIDGE_START} | C4 D4 r:2 | ${JOIE_END}`),
    left(`${'r:4 | '.repeat(11)}r:2 G3:2 | ${REST_2} | ${REST_2}`),
  ]),
  song('piano', 'ah-vous-dirai-je-maman', 'Ah ! vous dirai-je, maman', ORIGINS.maman, { bpm: 92, difficulty: 3 }, [
    right(`${MAMAN_A} | ${MAMAN_B} | ${MAMAN_A}`),
  ]),
  song('piano', 'jingle-bells', 'Jingle Bells', ORIGINS.jingle, { bpm: 104, difficulty: 4 }, [
    right(JINGLE_CHORUS),
    triads(JINGLE_HARMONY),
  ]),
  song('piano', 'joy-to-the-world', 'Joy to the World', ORIGINS.joy, { bpm: 92, difficulty: 4 }, [joyRight(JOY)]),
];
