// File tree for the focused terminal's folder, colored by git status.
// Clicking a file opens it in $EDITOR, in a new tab.
import { View, div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { exec, focused, run, shared, spaces, theme, window } from "herdr";
import { iconFor } from "./icons.js";
import { parseListing, parseMarks, visibleRows } from "./tree.js";

// shortcut: draws at most 1000 rows, use v_virtual_list if folders get bigger than that.
const MAX_ROWS = 1000;
const STATUS = 'cd "$1" && git rev-parse --show-toplevel && git --no-optional-locks status --porcelain -z --no-renames -uall';
const COLORS = { M: "ansi3", A: "ansi2", U: "ansi2", D: "ansi1", "!": "ansi1" };

export default class Explorer extends View {
  init(_props, cx) {
    this.folders = new Map();
    this.marks = new Map();
    this.open = new Set();
    this.follow(cx);
    cx.timer.every(5000, (cx) => {
      const watching = window()?.active && shared("tokyo.panels")?.includes("explorer");
      // A mod reload can drop a load halfway, so an unfinished one is tried again.
      if (watching || !this.loaded) this.load(cx);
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
    this.loaded = false;
    this.load(cx);
  }

  load(cx) {
    const { root, machine } = this;
    if (!root) return;
    cx.spawn(async (cx) => {
      let folders = new Map(), marks = new Map(), error = null;
      try {
        const open = [...this.open].filter((path) => path.startsWith(root === "/" ? "/" : `${root}/`));
        const [listing, status] = await Promise.all([
          exec("find", [root, ...open, "-mindepth", "1", "-maxdepth", "1", "-printf", "%H\\0%Y\\0%f\\0"], { on: machine }),
          exec("sh", ["-c", STATUS, "status", root], { on: machine }),
        ]);
        folders = parseListing(listing.stdout);
        if (status.code === 0) marks = parseMarks(status.stdout);
        // A folder deleted while open makes find fail but still list the others.
        if (listing.code !== 0 && !folders.size) error = listing.stderr.trim();
      } catch (e) {
        error = String(e);
      }
      if (root !== this.root || machine !== this.machine) return;
      Object.assign(this, { folders, marks, error, loaded: true });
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
    const open = this.open.has(entry.path), mark = this.marks.get(entry.path);
    const ink = mark ? t[COLORS[mark]] : t.foreground;
    return h_flex().id(entry.path).h(28).flex_none().px(8).items_center().rounded(7).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => this.click(entry, cx))
      .children(Array.from({ length: entry.depth }, () => div().w(16).h_full().flex_none().pl(6).child(div().w(1).h_full().bg(t.border))))
      .child(div().w(18).flex_none().when(entry.dir, (el) => el.child(svg(`mods/files/chevron-${open ? "down" : "right"}.svg`).size(12).text_color(t.dim))))
      .child(image(iconFor(entry, open)).size(17).flex_none().mr(8))
      .child(div().flex_1().min_w(0).truncate().text_color(ink).child(entry.name))
      .when(Boolean(mark) && !entry.dir, (el) => el.child(div().flex_none().pl(8).text_size(11.5).text_color(ink).child(mark)))
      .when(Boolean(mark) && entry.dir, (el) => el.child(div().size(5).flex_none().mr(2).rounded(3).bg(ink)));
  }

  render(cx) {
    this.follow(cx);
    const t = theme(), rows = visibleRows(this.folders, this.open, this.root);
    return v_flex().size_full().min_h(0).text_color(t.foreground).text_size(13)
      .child(h_flex().h(36).flex_none().px(14).gap(8).items_center().text_size(12.5)
        .child(div().font_medium().child("Files"))
        .child(div().flex_1().min_w(0).truncate().text_right().text_color(t.dim).child(this.root?.split("/").pop() || "/")))
      .child(v_flex().id("tree").flex_1().min_h(0).overflow_y_scrollbar().px(6).pb(6)
        .children(rows.slice(0, MAX_ROWS).map((entry) => this.row(entry, t)))
        .when(rows.length > MAX_ROWS, (el) => el.child(div().p(8).text_color(t.dim).child(`${rows.length - MAX_ROWS} more not shown`)))
        .when(!rows.length, (el) => el.child(div().p(8).text_color(t.dim).child(this.error ?? (this.loaded ? "Empty folder" : "Loading…")))));
  }
}
