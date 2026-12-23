import { GRACE_CHORDS, JOIE_BRIDGE_START, JOIE_END, JOIE_THEME, JOY, octaveDown, strumQuarters } from '../melodies';
import { ORIGINS } from '../origins';
import { strings } from '../unit';
import { song } from './song';

const CLAIR_C = 'C4 C4 C4 D4 | E4:2 D4:2 | C4 E4 D4 D4 | C4:4';
const CLAIR_C_MIDDLE = 'D4 D4 D4 D4 | A3:2 A3:2 | D4 C4 B3 A3 | G3:4';

/** En sol majeur : aucune case au-delà de celles apprises. */
const JACQUES_G = 'G3 A3 B3 G3 | G3 A3 B3 G3 | B3 C4 D4:2 | B3 C4 D4:2';
const JACQUES_BELLS = 'D4:0.5 E4:0.5 D4:0.5 C4:0.5 B3 G3';

const SAINTS = [
  'r C4 E4 F4 | G4:4 | r C4 E4 F4 | G4:4',
  'r C4 E4 F4 | G4:2 E4:2 | C4:2 E4:2 | D4:4',
  'r E4 E4 D4 | C4:3 C4 | E4:2 G4:2 | G4 G4 F4:2',
  'r:2 E4 F4 | G4:2 E4:2 | C4:2 D4:2 | C4:4',
].join(' | ');

export const guitarSongs = [
  song('guitar', 'joy-to-the-world', 'Joy to the World', ORIGINS.joy, { bpm: 92, difficulty: 3 }, [
    strings(octaveDown(JOY)),
  ]),
  song('guitar', 'au-clair-de-la-lune', 'Au clair de la lune', ORIGINS.clair, { bpm: 80, difficulty: 2 }, [
    strings(`${CLAIR_C} | ${CLAIR_C} | ${CLAIR_C_MIDDLE} | ${CLAIR_C}`),
  ]),
  song('guitar', 'frere-jacques', 'Frère Jacques', ORIGINS.jacques, { bpm: 92, difficulty: 2 }, [
    strings(`${JACQUES_G} | ${JACQUES_BELLS} | ${JACQUES_BELLS} | G3 D3 G3:2 | G3 D3 G3:2`),
  ]),
  song('guitar', 'hymne-a-la-joie', 'Hymne à la joie', ORIGINS.joie, { bpm: 92, difficulty: 3 }, [
    strings(`${JOIE_THEME} | ${JOIE_BRIDGE_START} | C4 D4 G3:2 | ${JOIE_END}`),
  ]),
  song('guitar', 'when-the-saints', 'When the Saints Go Marching In', ORIGINS.saints, { bpm: 100, difficulty: 3 }, [
    strings(SAINTS),
  ]),
  song('guitar', 'amazing-grace', 'Amazing Grace', ORIGINS.grace, { bpm: 80, difficulty: 4, beatsPerBar: 3 }, [
    strings(strumQuarters(GRACE_CHORDS)),
  ]),
];
