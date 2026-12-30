// File tree for the focused terminal's folder. Clicking a file opens it in $EDITOR, in a new tab.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { exec, focused, run, shared, spaces, theme, window } from "herdr";
import { parseListing, visibleRows } from "./tree.js";

// shortcut: draws at most 1000 rows, use v_virtual_list if folders get bigger than that.
const MAX_ROWS = 1000;

export default class Explorer extends View {
  init(_props, cx) {
    this.folders = new Map();
    this.open = new Set();
    cx.timer.every(5000, (cx) => {
      if (window()?.active && shared("tokyo.panel") === "explorer") this.load(cx);
    });
  }

  // Follows the focused terminal, and keeps the last folder when focus has none.
  follow(cx) {
    const space = spaces().find((s) => s.active);
    const root = focused()?.cwd ?? this.root ?? space?.folder;
    const machine = space?.machine ?? null;
    if (!root || (root === this.root && machine === this.machine)) return;
    this.root = root;
    this.machine = machine;
    this.load(cx);
  }

  load(cx) {
    const { root, machine } = this;
    if (!root) return;
    cx.spawn(async (cx) => {
      let folders = new Map(), error = null;
      try {
        const open = [...this.open].filter((path) => path.startsWith(root === "/" ? "/" : `${root}/`));
        const result = await exec("find", [root, ...open, "-mindepth", "1", "-maxdepth", "1", "-printf", "%H\\0%Y\\0%f\\0"], { on: machine });
        folders = parseListing(result.stdout);
        // A folder deleted while open makes find fail but still list the others.
        if (result.code !== 0 && !folders.size) error = result.stderr.trim();
      } catch (e) {
        error = String(e);
      }
      if (root !== this.root || machine !== this.machine) return;
      this.folders = folders;
      this.error = error;
      cx.notify();
    });
  }

  click(entry, cx) {
    if (!entry.dir) {
      run("tab.new", { name: entry.name, folder: this.root, argv: ["sh", "-c", 'exec ${EDITOR:-micro} "$1"', "edit", entry.path] });
      return;
    }
    if (!this.open.delete(entry.path)) this.open.add(entry.path);
    this.load(cx);
    cx.notify();
  }

  row(entry, t) {
    const chevron = this.open.has(entry.path) ? "down" : "right";
    return h_flex().id(entry.path).h(26).flex_none().pl(8 + entry.depth * 14).pr(8).gap(6).items_center().rounded(6).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => this.click(entry, cx))
      .child(entry.dir ? svg(`mods/files/chevron-${chevron}.svg`).size(12).flex_none().text_color(t.dim) : div().w(12).flex_none())
      .child(svg(`mods/files/${entry.dir ? "folder" : "file"}.svg`).size(14).flex_none().text_color(entry.dir ? t.accent : t.dim))
      .child(div().flex_1().min_w(0).truncate().child(entry.name));
  }

  render(cx) {
    this.follow(cx);
    const t = theme(), rows = visibleRows(this.folders, this.open, this.root);
    return v_flex().size_full().min_h(0).bg(t.background).text_color(t.foreground).text_size(13)
      .child(h_flex().h(32).flex_none().px(14).gap(8).items_center().text_size(12.5)
        .child(div().font_medium().child("Explorer"))
        .child(div().flex_1().min_w(0).truncate().text_right().text_color(t.dim).child(this.root?.split("/").pop() || "/")))
      .child(v_flex().id("tree").flex_1().min_h(0).overflow_y_scrollbar().p(6)
        .children(rows.slice(0, MAX_ROWS).map((entry) => this.row(entry, t)))
        .when(rows.length > MAX_ROWS, (el) => el.child(div().p(8).text_color(t.dim).child(`${rows.length - MAX_ROWS} more not shown`)))
        .when(!rows.length, (el) => el.child(div().p(8).text_color(t.dim).child(this.error ?? "Empty folder"))));
  }
}
