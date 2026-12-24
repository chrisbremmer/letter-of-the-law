// Two simple players. repeat seals the same law every week, to show whether one law wins on its own. script does what a list says, then nothing.
export const repeat = (short) => ({ name: `repeat:${short}`, decide: () => ({ type: 'short', short: short.split(' ; ') }) });
export const script = (list) => ({ name: 'script', decide: ({ week }) => list[week - 1] ?? { type: 'none' } });
