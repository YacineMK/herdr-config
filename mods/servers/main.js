// Dev servers listening on this computer. Clicking one opens it in the browser.
import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { exec, home, notify, shared, theme, window } from "herdr";
import { inProjects, parseListeners } from "./parse.js";

const FOLDERS = 'for pid; do echo "$pid $(readlink "/proc/$pid/cwd")"; done';

export default class Servers extends View {
  init(_props, cx) {
    this.servers = [];
    this.load(cx);
    cx.timer.every(5000, (cx) => {
      if (window()?.active && shared("tokyo.panel") === "servers") this.load(cx);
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

  row(server, t) {
    return h_flex().id(`port-${server.port}`).h(44).flex_none().px(8).gap(10).items_center().rounded(6).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => this.visit(server.port, cx))
      .child(div().size(7).flex_none().rounded(4).bg(t.done))
      .child(v_flex().flex_1().min_w(0)
        .child(div().truncate().child(server.folder.split("/").pop()))
        .child(div().text_size(11.5).text_color(t.dim).child(server.name)))
      .child(div().flex_none().text_color(t.accent).child(`:${server.port}`));
  }

  render() {
    const t = theme();
    return v_flex().size_full().min_h(0).bg(t.background).text_color(t.foreground).text_size(13)
      .child(h_flex().h(32).flex_none().px(14).items_center().text_size(12.5).font_medium().child("Servers"))
      .child(v_flex().id("servers").flex_1().min_h(0).overflow_y_scrollbar().p(6)
        .when(Boolean(this.error), (el) => el.child(div().p(8).text_color(t.blocked).child(this.error)))
        .when(!this.error && !this.servers.length, (el) => el.child(div().p(8).text_color(t.dim).child(this.loaded ? "No dev servers running" : "Loading…")))
        .children(this.servers.map((server) => this.row(server, t))));
  }
}
