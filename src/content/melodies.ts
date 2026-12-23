/** Mélodies partagées entre les concerts et les chansons, une chaîne de mesures chacune. */

export const CLAIR_PHRASE = 'C4 C4 C4 D4 | E4:2 D4:2 | C4 E4 D4 D4 | C4:2 r:2';

const JOIE_START = 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4';
export const JOIE_THEME = `${JOIE_START} | E4:1.5 D4:0.5 D4:2 | ${JOIE_START} | D4:1.5 C4:0.5 C4:2`;

export const JOIE_BRIDGE_START = 'D4 D4 E4 C4 | D4 E4:0.5 F4:0.5 E4 C4 | D4 E4:0.5 F4:0.5 E4 D4';
export const JOIE_END = `${JOIE_START} | D4:1.5 C4:0.5 C4:2`;

export const MAMAN_A = 'C4 C4 G4 G4 | A4/5 A4/5 G4:2/4 | F4 F4 E4 E4 | D4 D4 C4:2';
export const MAMAN_B = 'G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2';

export const JINGLE_START =
  'E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:0.5 | E4:4 | F4 F4 F4:1.5 F4:0.5 | F4 E4 E4 E4:0.5 E4:0.5';
export const JINGLE_END_OPEN = 'E4 D4 D4 E4 | D4:2 G4:2';
export const JINGLE_END_CLOSE = 'G4 G4 F4 D4 | C4:4';

/** Refrain complet, et un accord par mesure pour la main gauche. */
export const JINGLE_CHORUS = `${JINGLE_START} | ${JINGLE_END_OPEN} | ${JINGLE_START} | ${JINGLE_END_CLOSE}`;
export const JINGLE_HARMONY = 'C C C C F C G G C C C C F C G C';

/** Couplets d'accords : un accord par mesure à trois temps, gratté sur chaque temps. */
export const GRACE_CHORDS = 'G G C G G Em D D G G C G Em D G G';
export const strumQuarters = (chords: string): string =>
  chords.split(' ').map((chord) => `${chord} ${chord} ${chord}`).join(' | ');
