// Linux players (Spotify, browsers, mpv...) all answer to a D-Bus name with this prefix.
const PREFIX = "org.mpris.MediaPlayer2.";

export function parsePlayers(stdout) {
  return JSON.parse(stdout).data[0].filter((name) => name.startsWith(PREFIX));
}

// Reads `busctl --json=short get-property ... PlaybackStatus Metadata`: one JSON value per line.
export function parseTrack(player, stdout) {
  const [status, metadata] = stdout.trim().split("\n").map((line) => JSON.parse(line).data);
  const read = (key) => metadata[key]?.data ?? "";
  const url = read("xesam:url");
  return {
    player,
    playing: status === "Playing",
    stopped: status === "Stopped",
    title: read("xesam:title"),
    cover: read("mpris:artUrl"),
    artist: [read("xesam:artist")].flat().join(", "),
    source: player.startsWith(`${PREFIX}spotify`) || url.startsWith("https://open.spotify.com/") ? "spotify"
      : /^https:\/\/((www|music|m)\.)?youtube\.com\//.test(url) ? "youtube" : "other",
  };
}

// Where a cover is copied to: Herdr only draws images from its own folder, and caches them by name.
export function coverFile(url) {
  if (!/^(file|https):\/\//.test(url)) return null;
  let hash = 0;
  for (const char of url) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return `${hash.toString(16)}.${/\.(png|webp)$/i.exec(url)?.[1].toLowerCase() ?? "jpg"}`;
}

// What is playing wins, then the player shown before, then any paused one.
export function pickTrack(tracks, last) {
  const live = tracks.filter((track) => track.title && !track.stopped);
  return live.find((track) => track.playing) ?? live.find((track) => track.player === last) ?? live[0] ?? null;
}
