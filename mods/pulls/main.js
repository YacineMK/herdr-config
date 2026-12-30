// Your open GitHub pull requests and their checks. Clicking one opens it in the browser.
import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { exec, notify, shared, theme, window } from "herdr";
import { QUERY, parsePulls } from "./parse.js";

export default class Pulls extends View {
  init(_props, cx) {
    this.pulls = [];
    this.load(cx);
    cx.timer.every(120000, (cx) => {
      if (window()?.active && shared("tokyo.panel") === "pulls") this.load(cx);
    });
  }

  load(cx) {
    cx.spawn(async (cx) => {
      try {
        const result = await exec("gh", ["api", "graphql", "-f", `query=${QUERY}`]);
        if (result.code !== 0) throw new Error(result.stderr.trim());
        this.pulls = parsePulls(result.stdout);
        this.error = null;
      } catch (e) {
        this.error = String(e);
      }
      this.loaded = true;
      cx.notify();
    });
  }

  visit(url, cx) {
    cx.spawn(async () => {
      try {
        await exec("xdg-open", [url]);
      } catch (e) {
        notify({ title: "Could not open the browser", body: String(e), level: "error" });
      }
    });
  }

  row(pull, t) {
    const color = { passing: t.done, failing: t.blocked, running: t.working }[pull.checks] ?? t.dim;
    return h_flex().id(pull.url).h(48).flex_none().px(8).gap(10).items_center().rounded(6).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => this.visit(pull.url, cx))
      .child(div().size(7).flex_none().rounded(4).bg(color))
      .child(v_flex().flex_1().min_w(0)
        .child(div().truncate().child(pull.title))
        .child(div().truncate().text_size(11.5).text_color(t.dim)
          .child(`${pull.repo} #${pull.number} · ${pull.draft ? "draft · " : ""}${pull.checks}`)));
  }

  render() {
    const t = theme();
    return v_flex().size_full().min_h(0).bg(t.background).text_color(t.foreground).text_size(13)
      .child(h_flex().h(32).flex_none().px(14).items_center().text_size(12.5)
        .child(div().flex_1().font_medium().child("Pull requests"))
        .child(div().id("refresh").cursor_pointer().text_color(t.dim).hover((s) => s.text_color(t.foreground))
          .on_click((_e, cx) => this.load(cx)).child("Refresh")))
      .child(v_flex().id("pulls").flex_1().min_h(0).overflow_y_scrollbar().p(6)
        .when(Boolean(this.error), (el) => el.child(div().p(8).text_color(t.blocked).child(this.error)))
        .when(!this.error && !this.pulls.length, (el) => el.child(div().p(8).text_color(t.dim).child(this.loaded ? "No open pull requests" : "Loading…")))
        .children(this.pulls.map((pull) => this.row(pull, t))));
  }
}
