// memory.js — the Moth remembers. Every branched choice, the first
// ground she ever sets down on, and each world she strips bare is kept
// in state.memory for the rest of the run and read back in three
// places: the THE MOTH REMEMBERS panel under the flight Survey Log,
// the choice card's footer (she will remember this choice), and the
// Survey Complete screen's remembered line. It is not only a record:
// a rescued survivor watches the dark for her — an un-scanned mine
// that closes inside warning range is marked REMEMBERED DANGER over
// its shroud before it can wake, once per mine, because she remembers
// what mines did to ships she knew.

// The run's remembered facts, oldest first, capped so the panel and
// the result line stay a single breath. Duplicates are refused — a
// fact remembered twice is remembered once.
export function remember(state, text) {
  if (!state.memory) state.memory = [];
  if (state.memory.includes(text)) return;
  state.memory.push(text);
  if (state.memory.length > 6) state.memory.shift();
}

// The remembered facts as one line, for the result screen.
export function memoryLine(state) {
  if (!state.memory || state.memory.length === 0) return '';
  return state.memory.join(' · ');
}

// The survivor's warning: called from mine proximity. Only a soul
// aboard can give it, only an un-scanned live mine can draw it, and
// each mine earns it once. Returns true when the warning is new, so
// the caller can log it in the same breath.
export function survivorWarning(state, signal) {
  if (!state.survivor) return false;
  if (signal.identified || signal.done || signal.swallowed) return false;
  if (signal.survivorWarned) return false;
  signal.survivorWarned = true;
  remember(state, 'HER WARNING — A MINE, REMEMBERED');
  return true;
}
