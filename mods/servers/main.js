// Sidebar list of the dev servers on this computer. Clicking one opens it in the browser.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { exec, home, notify, settings, theme, window } from "herdr";
import { inProjects, parseListeners } from "./parse.js";

const TILES = ["ansi4", "ansi5", "ansi6", "ansi2", "ansi3", "ansi1"];
const FOLDERS = 'for pid; do echo "$pid $(readlink "/proc/$pid/cwd")"; done';

export default class Servers extends View {
  init(_props, cx) {
    this.servers = [];
    this.load(cx);
    cx.timer.every(5000, (cx) => {
      if (window()?.active) this.load(cx);
    });
  }

  load(cx) {
    cx.spawn(async (cx) => {
      try {
        const listening = await exec("ss", ["-ltnpH"]);
        if (listening.code !== 0) throw new Error(listening.stderr.trim());
        const servers = parseListeners(listening.stdout);
        const folders = await exec("sh", ["-c", FOLDERS, "folders", ...servers.map((s) => s.pid)]);
        this.servers = inProjects(servers, folders.stdout, home());
        this.error = null;
      } catch (e) {
        this.error = String(e);
      }
      this.loaded = true;
      cx.notify();
    });
  }

  visit(port, cx) {
    cx.spawn(async () => {
      try {
        await exec("xdg-open", [`http://localhost:${port}`]);
      } catch (e) {
        notify({ title: "Could not open the browser", body: String(e), level: "error" });
      }
    });
  }

  // The folded sidebar only has room for the tile.
  row(server, t, narrow) {
    const name = server.folder.split("/").pop(), color = t[TILES[server.port % TILES.length]];
    return h_flex().id(`port-${server.port}`).h(42).flex_none().px(narrow ? 0 : 8).gap(10).items_center().rounded(8).cursor_pointer()
      .when(narrow, (el) => el.justify_center())
      .tooltip(`Open localhost:${server.port}`)
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => this.visit(server.port, cx))
      .child(h_flex().size(18).flex_none().items_center().justify_center().rounded(5).bg(color)
        .text_size(10.5).font_semibold().text_color(t.chrome).child(name[0].toUpperCase()))
      .when(!narrow, (el) => el
        .child(v_flex().flex_1().min_w(0)
          .child(div().truncate().child(name))
          .child(div().truncate().text_size(11.5).text_color(t.dim).child(`${server.name} :${server.port}`)))
        .child(svg("mods/servers/arrow.svg").size(13).flex_none().text_color(t.dim)));
  }

  render() {
    const t = theme(), narrow = this.width < 160;
    const note = this.error ?? (this.loaded ? "Nothing running" : "Loading…");
    return v_flex().id("root").size_full().min_h(0).text_color(t.foreground).text_size(13)
      .on_size_change((size, cx) => { this.width = size.width / settings().zoom; cx.notify(); })
      .when(!narrow, (el) => el.child(h_flex().h(30).flex_none().mt(6).px(16).gap(6).items_center().text_size(11.5).font_medium().text_color(t.dim)
        .child("Servers").when(this.servers.length > 0, (el) => el.child(String(this.servers.length)))))
      .child(v_flex().id("servers").flex_1().min_h(0).overflow_y_scrollbar().mode("hover").px(narrow ? 0 : 8)
        .when(!narrow && (this.error || !this.servers.length), (el) => el.child(div().px(8).text_size(12).text_color(this.error ? t.blocked : t.dim).child(note)))
        .children(this.servers.map((server) => this.row(server, t, narrow))));
  }
}
