/*
  Every sound in Tiffin has a name (a cue). A cue plays /sounds/<cue>.mp3 when that file is listed in
  SOUND_FILES, otherwise a tiny ZzFX synth placeholder. To swap in recorded sounds (ElevenLabs),
  drop the mp3 into public/sounds and add its cue to SOUND_FILES. No other code changes.
*/

export const CUES = [
  "ui-tap",
  "stud-earn",
  "reward-redeem",
  "countdown-tick",
  "countdown-go",
  "win",
  "lose",
  "new-best",
  "brick-place",
  "brick-perfect",
  "brick-trim",
  "tower-fall",
  "chop",
  "branch-hit",
  "piece-place",
  "line-clear",
  "tug-tap",
  "signal-bell",
  "false-start",
  "drop-land",
  "dice-roll",
  "token-hop",
  "capture",
  "puck-hit",
  "goal",
] as const;

export type Cue = (typeof CUES)[number];

/** Cues that have a recorded file in public/sounds (made with ElevenLabs, trimmed and normalised). */
export const SOUND_FILES: readonly Cue[] = [
  "branch-hit",
  "brick-perfect",
  "brick-place",
  "brick-trim",
  "chop",
  "countdown-go",
  "countdown-tick",
  "drop-land",
  "false-start",
  "line-clear",
  "lose",
  "new-best",
  "piece-place",
  "reward-redeem",
  "signal-bell",
  "stud-earn",
  "tower-fall",
  "tug-tap",
  "ui-tap",
  "win",
];

type ZzfxParams = (number | undefined)[];

/* Placeholder synth recipes (volume, randomness, frequency, attack, sustain, release, shape, shapeCurve,
   slide, deltaSlide, pitchJump, pitchJumpTime, repeatTime, noise, modulation, bitCrush, delay,
   sustainVolume, decay, tremolo, filter). Randomness is 0 so they cache. */
export const PLACEHOLDERS: Record<Cue, ZzfxParams> = {
  "ui-tap": [0.5, 0, 900, 0, 0.01, 0.03, 1, 2, , , , , , , , , , 0.5],
  "stud-earn": [0.8, 0, 1400, 0.01, 0.03, 0.14, 1, 1.5, , , 700, 0.05],
  "reward-redeem": [0.9, 0, 523, 0.02, 0.12, 0.3, 1, 1.8, , , 262, 0.1, , , , , , 0.7],
  "countdown-tick": [0.6, 0, 440, 0, 0.02, 0.05, 0, 1.5],
  "countdown-go": [0.9, 0, 880, 0.01, 0.08, 0.2, 0, 1.5, , , 440, 0.06],
  win: [0.9, 0, 392, 0.02, 0.25, 0.45, 0, 1.6, , , 196, 0.12, 0.12],
  lose: [0.8, 0, 330, 0.02, 0.15, 0.4, 2, 1, -3, , , , , , , , , 0.6],
  "new-best": [0.9, 0, 700, 0.02, 0.2, 0.4, 1, 1.6, 8, , 350, 0.1],
  "brick-place": [0.9, 0, 190, 0, 0.02, 0.08, 4, 1.5, , , , , , 0.6, , , , 0.5],
  "brick-perfect": [0.8, 0, 1200, 0, 0.05, 0.18, 1, 2, , , 600, 0.04],
  "brick-trim": [0.7, 0, 220, 0, 0.03, 0.15, 4, 1, -1],
  "tower-fall": [0.9, 0, 120, 0.02, 0.3, 0.6, 4, 1, -0.5, , , , , 1, , 0.1],
  chop: [0.9, 0, 260, 0, 0.02, 0.09, 4, 2, , , , , , 0.4],
  "branch-hit": [0.9, 0, 160, 0, 0.05, 0.3, 2, 1, -6],
  "piece-place": [0.7, 0, 320, 0, 0.02, 0.06, 4, 1.5],
  "line-clear": [0.8, 0, 600, 0.01, 0.1, 0.3, 1, 1.5, 10, , , , 0.05],
  "tug-tap": [0.4, 0, 500, 0, 0.01, 0.03, 1, 2],
  "signal-bell": [0.9, 0, 1568, 0, 0.1, 0.6, 0, 1.5, , , , , , , , , , 0.8],
  "false-start": [0.8, 0, 110, 0, 0.15, 0.2, 2, 1, , , , , , , , , , 1],
  "drop-land": [0.8, 0, 240, 0, 0.02, 0.1, 4, 1.5, -2],
  "dice-roll": [0.7, 0, 160, 0, 0.18, 0.08, 4, 1, , , , , 0.035, 1.2],
  "token-hop": [0.35, 0, 620, 0, 0.01, 0.04, 1, 2, 2],
  capture: [0.8, 0, 300, 0.01, 0.12, 0.25, 2, 1.4, -4, , , , , 0.3],
  "puck-hit": [0.7, 0, 520, 0, 0.01, 0.05, 4, 2, , , , , , 0.8],
  goal: [0.9, 0, 523, 0.02, 0.18, 0.35, 0, 1.6, , , 262, 0.08, 0.09],
};
