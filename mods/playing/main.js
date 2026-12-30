// What Spotify, YouTube or any other player is playing, with controls.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { exec, notify, settings, theme, window } from "herdr";
import { parsePlayers, parseTrack, pickTrack } from "./parse.js";

const PATH = "/org/mpris/MediaPlayer2", PLAYER = "org.mpris.MediaPlayer2.Player";
const COLORS = { spotify: "ansi2", youtube: "ansi1", other: "accent" };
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
    });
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
    const toggle = track && this.button(track.playing ? "pause" : "play", track.playing ? "Pause" : "Play", "PlayPause", t);
    return h_flex().id("root").size_full().px(narrow ? 0 : 16).gap(10).items_center().border_t(1).border_color(t.border)
      .text_size(12.5).text_color(t.foreground)
      .on_size_change((size, cx) => { this.width = size.width / settings().zoom; cx.notify(); })
      .when(narrow, (el) => el.justify_center().when(Boolean(track), (el) => el.child(toggle)))
      .when(!narrow, (el) => el
        .child(svg("mods/playing/music.svg").size(16).flex_none().text_color(track ? t[COLORS[track.source]] : t.dim))
        .child(v_flex().flex_1().min_w(0)
          .child(div().truncate().text_color(track ? t.foreground : t.dim).child(track?.title ?? "Nothing playing"))
          .when(Boolean(track?.artist), (el) => el.child(div().truncate().text_size(11.5).text_color(t.dim).child(track.artist))))
        .when(Boolean(track), (el) => el.child(h_flex().flex_none().mr(-8)
          .child(this.button("previous", "Previous", "Previous", t)).child(toggle).child(this.button("next", "Next", "Next", t)))));
  }
}
