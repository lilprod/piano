export const MIN_SPEED = 0.5;
/** « Plus lentement » : 15 % de moins, sans descendre sous la moitié. */
export const slowed = (speed: number) => Math.max(MIN_SPEED, Math.round((speed - 0.15) * 100) / 100);
