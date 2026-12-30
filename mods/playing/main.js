// What Spotify, YouTube or any other player is playing, with controls.
import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { appHome, exec, notify, settings, theme, window } from "herdr";
import { coverFile, parsePlayers, parseTrack, pickTrack } from "./parse.js";

const PATH = "/org/mpris/MediaPlayer2", PLAYER = "org.mpris.MediaPlayer2.Player";
const NAMES = { spotify: "Spotify", youtube: "YouTube" };
const COLORS = { spotify: "ansi2", youtube: "ansi1", other: "accent" };
// Fetches one cover into the folder, then drops the older ones.
const COVER = `mkdir -p "$1" && cd "$1" || exit 1
if [ ! -s "$3" ]; then
  case "$2" in
    https://*) curl -fsSL --proto =https --max-time 10 --max-filesize 5000000 -o "$3.part" -- "$2" ;;
    *) cp -- "$2" "$3.part" ;;
  esac && mv -- "$3.part" "$3" || exit 1
fi
find . -maxdepth 1 -type f ! -name "$3" -delete`;
const bus = (...args) => exec("busctl", ["--user", "--json=short", ...args], { timeout: 3000 });

export default class Playing extends View {
  init(_props, cx) {
    this.load(cx);
    cx.timer.every(2000, (cx) => { if (window()?.active) this.load(cx); });
  }

  load(cx) {
    if (this.loading) return;
    this.loading = true;
    cx.spawn(async (cx) => {
      let track = null;
      try {
        const names = await bus("call", "org.freedesktop.DBus", "/", "org.freedesktop.DBus", "ListNames");
        const tracks = await Promise.all(parsePlayers(names.stdout).map(async (player) => {
          // A player can quit between the two calls, or not answer.
          try {
            const result = await bus("get-property", player, PATH, PLAYER, "PlaybackStatus", "Metadata");
            return result.code === 0 ? parseTrack(player, result.stdout) : null;
          } catch { return null; }
        }));
        track = pickTrack(tracks.filter(Boolean), this.track?.player);
      } catch {}
      this.loading = false;
      if (JSON.stringify(track) === JSON.stringify(this.track)) return;
      this.track = track;
      cx.notify();
      if (track?.cover !== this.coverUrl) await this.loadCover(track?.cover, cx);
    });
  }

  async loadCover(url, cx) {
    this.coverUrl = url;
    this.cover = null;
    const file = coverFile(url ?? "");
    if (file) {
      try {
        const source = url.startsWith("file://") ? decodeURIComponent(url.slice(7)) : url;
        const result = await exec("sh", ["-c", COVER, "cover", `${appHome()}/covers`, source, file]);
        if (this.coverUrl === url && result.code === 0) this.cover = `covers/${file}`;
      } catch {} // No cover: the music note stays.
    }
    cx.notify();
  }

  press(method, cx) {
    const { player } = this.track;
    cx.spawn(async (cx) => {
      try {
        const result = await bus("call", player, PATH, PLAYER, method);
        if (result.code !== 0) throw new Error(result.stderr.trim());
      } catch (e) {
        notify({ title: "The player did not respond", body: String(e), level: "error" });
      }
      await cx.sleep(200); // Players report the change a moment later.
      this.load(cx);
    });
  }

  button(icon, label, method, t) {
    return h_flex().id(method).size(26).flex_none().items_center().justify_center().rounded(6).cursor_pointer()
      .text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground)).tooltip(label).accessibility_label(label)
      .on_click((_e, cx) => this.press(method, cx))
      .child(svg(`mods/playing/${icon}.svg`).size(15));
  }

  render() {
    const t = theme(), track = this.track, narrow = this.width < 160;
    // Video thumbnails are 16:9, album covers are square.
    const wide = track?.source === "youtube" && Boolean(this.cover);
    const toggle = track && this.button(track.playing ? "pause" : "play", track.playing ? "Pause" : "Play", "PlayPause", t);
    return h_flex().id("root").size_full().px(narrow ? 0 : 12).gap(12).items_center().border_t(1).border_color(t.border)
      .text_size(12.5).text_color(t.foreground)
      .on_size_change((size, cx) => { this.width = size.width / settings().zoom; cx.notify(); })
      .when(narrow, (el) => el.justify_center().when(Boolean(track), (el) => el.child(toggle)))
      .when(!narrow, (el) => el
        .child(h_flex().w(wide ? 100 : 64).h(wide ? 56 : 64).flex_none().items_center().justify_center().rounded(8).overflow_hidden().bg(t.hover)
          .when(Boolean(this.cover), (el) => el.child(image(this.cover).size_full().rounded(8)))
          .when(!this.cover, (el) => el.child(svg("mods/playing/music.svg").size(24).text_color(track ? t[COLORS[track.source]] : t.dim))))
        .child(v_flex().flex_1().min_w(0)
          .child(div().truncate().font_medium().text_color(track ? t.foreground : t.dim).child(track?.title ?? "Nothing playing"))
          .when(Boolean(track?.artist), (el) => el.child(div().truncate().text_size(11.5).text_color(t.dim).child(track.artist)))
          .when(Boolean(track), (el) => el.child(h_flex().mt(4).ml(-6).gap(4).items_center()
            .child(this.button("previous", "Previous", "Previous", t)).child(toggle).child(this.button("next", "Next", "Next", t))
            .child(div().flex_1())
            .when(!wide && track.source !== "other", (el) => el.child(div().flex_none().text_size(10.5).text_color(t[COLORS[track.source]]).child(NAMES[track.source])))))));
  }
}
