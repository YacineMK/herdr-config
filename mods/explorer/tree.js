// Reads `find -printf '%H\0%Y\0%f\0'` into a map of folder -> entries, folders first.
export function parseListing(stdout) {
  const fields = stdout.split("\0"), folders = new Map();
  for (let i = 0; i + 2 < fields.length; i += 3) {
    const [folder, type, name] = fields.slice(i, i + 3);
    if (name === ".git") continue;
    if (!folders.has(folder)) folders.set(folder, []);
    folders.get(folder).push({ name, path: `${folder === "/" ? "" : folder}/${name}`, dir: type === "d" });
  }
  for (const entries of folders.values()) {
    entries.sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name));
  }
  return folders;
}

// The rows on screen: every entry whose parents are all open.
export function visibleRows(folders, open, folder, depth = 0) {
  return (folders.get(folder) ?? []).flatMap((entry) => [
    { ...entry, depth },
    ...(entry.dir && open.has(entry.path) ? visibleRows(folders, open, entry.path, depth + 1) : []),
  ]);
}
