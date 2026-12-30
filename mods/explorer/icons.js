import material from "./material.js";

// Own keys only: a file called "constructor" must not find Object's.
const pick = (map, key) => (Object.hasOwn(map, key) ? map[key] : null);

function fileIcon(name) {
  const exact = pick(material.files, name);
  if (exact) return exact;
  // Longest ending first, so "a.test.js" is a test before it is JavaScript.
  for (let at = name.indexOf("."); at >= 0; at = name.indexOf(".", at + 1)) {
    const icon = pick(material.extensions, name.slice(at + 1));
    if (icon) return icon;
  }
  return "file";
}

export function iconFor(entry, open) {
  const name = entry.name.toLowerCase();
  const icon = entry.dir ? (pick(material.folders, name) ?? "folder") + (open ? "-open" : "") : fileIcon(name);
  return `mods/explorer/material/${icon}.svg`;
}
