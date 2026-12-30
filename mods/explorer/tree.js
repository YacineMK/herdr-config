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

// Reads the repo's top folder, a newline, then `git status --porcelain -z`, into path -> mark.
// Every folder above a change is marked too.
export function parseMarks(stdout) {
  const end = stdout.indexOf("\n"), top = stdout.slice(0, end), marks = new Map();
  if (end < 0) return marks;
  for (const line of stdout.slice(end + 1).split("\0").filter(Boolean)) {
    const code = line.slice(0, 2);
    const mark = code === "??" ? "U" : /U|AA|DD/.test(code) ? "!" : code.includes("D") ? "D" : code.includes("A") ? "A" : "M";
    let path = `${top}/${line.slice(3)}`;
    marks.set(path, mark);
    while ((path = path.slice(0, path.lastIndexOf("/"))).length > top.length) {
      if (marks.get(path) !== "M") marks.set(path, mark);
    }
  }
  return marks;
}
