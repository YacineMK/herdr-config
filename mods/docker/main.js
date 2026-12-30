// Docker containers on this computer. Clicking one follows its logs in a new tab.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { exec, notify, run, shared, theme, window } from "herdr";
import { parseContainers } from "./parse.js";

export default class Docker extends View {
  init(_props, cx) {
    this.containers = [];
    this.busy = new Set();
    this.load(cx);
    cx.timer.every(5000, (cx) => {
      if (window()?.active && shared("tokyo.panels")?.includes("docker")) this.load(cx);
    });
  }

  load(cx) {
    cx.spawn(async (cx) => {
      try {
        const result = await exec("docker", ["ps", "-a", "--format", "{{json .}}"]);
        if (result.code !== 0) throw new Error(result.stderr.trim());
        this.containers = parseContainers(result.stdout);
        this.error = null;
      } catch (e) {
        this.error = String(e);
      }
      this.loaded = true;
      cx.notify();
    });
  }

  // action: start, stop or restart
  act(action, container, cx) {
    if (this.busy.has(container.id)) return;
    this.busy.add(container.id);
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const result = await exec("docker", [action, container.id], { timeout: 60000 });
        if (result.code !== 0) throw new Error(result.stderr.trim());
      } catch (e) {
        notify({ title: `Could not ${action} ${container.name}`, body: String(e), level: "error" });
      }
      this.busy.delete(container.id);
      this.load(cx);
    });
  }

  button(action, container, t) {
    const label = action[0].toUpperCase() + action.slice(1);
    return h_flex().id(`${action}-${container.id}`).size(26).flex_none().items_center().justify_center().rounded(6)
      .text_color(t.dim).hover((s) => s.bg(t.hover).text_color(t.foreground)).tooltip(label).accessibility_label(`${label} ${container.name}`)
      .on_click((_e, cx) => { cx.stop_propagation(); this.act(action, container, cx); })
      .child(svg(`mods/docker/${action}.svg`).size(14));
  }

  row(container, t) {
    const { id, name, running, health, status, ports } = container;
    const color = !running && health === "ok" ? t.dim : { ok: t.done, starting: t.working, bad: t.blocked }[health];
    return h_flex().id(id).h(46).flex_none().px(8).gap(10).items_center().rounded(7).cursor_pointer()
      .hover((s) => s.bg(t.hover)).tooltip("Follow logs")
      .on_click(() => run("tab.new", { name: `${name} logs`, argv: ["docker", "logs", "-f", "--tail", "200", id] }))
      .child(div().size(7).flex_none().rounded(4).bg(color))
      .child(v_flex().flex_1().min_w(0)
        .child(div().truncate().text_color(running ? t.foreground : t.muted).child(name))
        .child(div().truncate().text_size(11.5).text_color(t.dim).child([status, ...ports.map((p) => `:${p}`)].join(" · "))))
      .when(this.busy.has(id), (el) => el.child(svg("mods/workspace-chrome/spinner.svg").size(13).flex_none().mr(6).text_color(t.working).spin(900)))
      .when(!this.busy.has(id), (el) => el.children((running ? ["restart", "stop"] : ["start"]).map((action) => this.button(action, container, t))));
  }

  render() {
    const t = theme(), up = this.containers.filter((c) => c.running).length;
    const rows = this.containers.flatMap((container, i) => [
      ...(container.project === this.containers[i - 1]?.project ? []
        : [div().h(26).flex_none().px(8).pt(6).truncate().text_size(11.5).font_medium().text_color(t.dim).child(container.project)]),
      this.row(container, t),
    ]);
    return v_flex().size_full().min_h(0).text_color(t.foreground).text_size(13)
      .child(h_flex().h(36).flex_none().px(14).items_center().text_size(12.5)
        .child(div().flex_1().font_medium().child("Docker"))
        .when(this.containers.length > 0, (el) => el.child(div().text_color(t.dim).child(`${up} of ${this.containers.length} running`))))
      .child(v_flex().id("containers").flex_1().min_h(0).overflow_y_scrollbar().px(6).pb(6)
        .when(Boolean(this.error), (el) => el.child(div().p(8).text_color(t.blocked).child(this.error)))
        .when(!this.error && !rows.length, (el) => el.child(div().p(8).text_color(t.dim).child(this.loaded ? "No containers" : "Loading…")))
        .children(this.error ? [] : rows));
  }
}
