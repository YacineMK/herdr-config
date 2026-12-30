// Which group each space is in. A space nobody moved goes by its folder: ~/work/api is in Work.
export const DEFAULTS = { names: ["Work", "Personal"], of: {} };

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

// null: in no group. `of` holds the spaces someone moved: id -> name, or null for none.
export function groupOf(space, { names, of }) {
  if (space.id in of) return names.includes(of[space.id]) ? of[space.id] : null;
  const folders = (space.folder ?? "").split(/[\\/]/);
  return names.find((name) => folders.some((folder) => same(folder, name))) ?? null;
}

// Rows by group, the ungrouped ones last. A worktree stays under its checkout unless someone moved it.
export function arrange(rows, state) {
  const groups = new Map([...state.names, null].map((name) => [name, []]));
  let above = null;
  for (const row of rows) {
    if (!(row.tree && !(row.w.id in state.of))) above = groupOf(row.w, state);
    groups.get(above).push(row);
  }
  return [...groups].map(([name, rows]) => ({ name, rows })).filter((g) => g.name !== null || g.rows.length);
}

export const move = (state, id, name) => ({ ...state, of: { ...state.of, [id]: name } });

// Adds a group, or finds the one already called that. null: not a name.
export function add(state, text) {
  const name = text.trim();
  if (!name) return null;
  const known = state.names.find((n) => same(n, name));
  return { name: known ?? name, state: known ? state : { ...state, names: [...state.names, name] } };
}

// null: not a name, or another group has it.
export function rename(state, from, text) {
  const to = text.trim();
  if (!to || state.names.some((n) => n !== from && same(n, to))) return null;
  return {
    names: state.names.map((n) => (n === from ? to : n)),
    of: Object.fromEntries(Object.entries(state.of).map(([id, n]) => [id, n === from ? to : n])),
  };
}

export const remove = (state, name) => ({
  names: state.names.filter((n) => n !== name),
  of: Object.fromEntries(Object.entries(state.of).filter(([, n]) => n !== name)),
});
