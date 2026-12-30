// The sidebar's spaces under groups such as Work and Personal. spaces.js and menus.js are Herdr's own
// (its sheet-side mod, Apache-2.0, see LICENSE), unchanged: they draw the rows and the space menu.
import { View, div } from "gpui-kit";
import { h_flex, v_flex, Input, InputState, ScrollHandle } from "gpui-base";
import { checking, closeOverlay, openOverlay, props, run, setShared, settings, shared, spaces, theme } from "herdr";
import { DEFAULTS, add, arrange, groupOf, move, remove, rename } from "./groups.js";
import { SidebarMenu, icon } from "./menus.js";
import { SpaceList } from "./spaces.js";

const read = () => shared("tokyo.groups") ?? DEFAULTS;
const write = (state) => setShared("tokyo.groups", state);
const popup = (options, height) => openOverlay({ mod: "space-groups", kind: "popup", width: 216, height, props: options });
const askName = (options) => openOverlay({ mod: "space-groups", kind: "dialog", width: 380, props: { menu: "name", ...options } });

class GroupedSpaces extends SpaceList {
  constructor(cx, persist) {
    super(cx, persist);
    try { this.closed = new Set(JSON.parse(localStorage.getItem("groups.closed") ?? "[]")); } catch { this.closed = new Set(); }
  }

  menu(w) {
    popup({ menu: "space", space: w.id }, 300 + 31 * read().names.length);
  }

  newSpace(group) {
    this.expected = { group, known: new Set(spaces().map((s) => s.id)), until: Date.now() + 5000 };
    run("space.new");
  }

  // Puts the space made by a group's + button in that group.
  settle(sp) {
    if (!this.expected) return;
    const made = sp.find((s) => !this.expected.known.has(s.id));
    if (made) write(move(read(), made.id, this.expected.group));
    if (made || Date.now() > this.expected.until) this.expected = null;
  }

  // Herdr's row reorders on a drop. This also moves the space to the group it was dropped in.
  drop(group) {
    const space = spaces().find((s) => s.id === this.held);
    this.held = null;
    if (space && groupOf(space, read()) !== group) write(move(read(), space.id, group));
  }

  header(t, { name, rows }) {
    const closed = this.closed.has(name);
    return h_flex().id(`group-${name}`).h(26).mt(4).px(8).gap(6).flex_none().items_center().rounded(7)
      .text_size(11.5).font_medium().text_color(t.dim).cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => {
        closed ? this.closed.delete(name) : this.closed.add(name);
        this.save("groups.closed", [...this.closed]);
        cx.notify();
      })
      .on_mouse_up("left", () => this.drop(name))
      .when(name !== null, (el) => el.on_mouse_down("right", () => popup({ menu: "group", group: name }, 120)))
      .child(icon(`chevron-${closed ? "right" : "down"}`, 11))
      .child(div().min_w(0).truncate().child(name ?? "Other"))
      .child(div().flex_1().opacity(0.8).child(String(rows.length)))
      .when(name !== null, (el) => el.child(h_flex().id(`group-new-${name}`).size(20).flex_none().items_center().justify_center().rounded(5)
        .hover((s) => s.bg(t.selected).text_color(t.foreground)).tooltip(`New space in ${name}`)
        .on_click((_e, cx) => { cx.stop_propagation(); this.newSpace(name); }).child(icon("plus", 12))));
  }

  grouped(t, narrow, sp, ms, colors) {
    // shortcut: with ssh machines the list stays grouped by machine, until someone needs both at once.
    if (this.machines.length || sp.some((s) => s.machine) || Object.keys(this.reconnecting).length) return super.grouped(t, narrow, sp, ms, colors);
    this.settle(sp);
    // Asked with no headers of its own, Herdr's list gives one row per space, in this order.
    const drawn = super.grouped(t, narrow, sp, ms, colors);
    const rows = this.ordered(sp, ms);
    if (rows.length !== drawn.length) return drawn;
    this.activeAt = -1;
    const out = [];
    for (const group of arrange(rows.map((r, i) => ({ ...r, el: drawn[i] })), read())) {
      if (!narrow) out.push(this.header(t, group));
      else if (out.length && group.rows.length) out.push(div().h(1).mx(12).my(4).flex_none().bg(t.border));
      if (!narrow && this.closed.has(group.name)) continue;
      for (const { w, el } of group.rows) {
        if (w.active) this.activeAt = out.length;
        out.push(narrow ? el : v_flex().flex_none().child(el)
          .on_mouse_down("left", () => { this.held = w.id; })
          .on_mouse_up("left", () => this.drop(group.name)));
      }
    }
    return out;
  }
}

class GroupMenu extends SidebarMenu {
  item(label, glyph, action) {
    return { label, icon: glyph, action: () => { closeOverlay(props().overlay); action(); } };
  }

  spaceItems() {
    const id = this.options.space, state = read();
    const space = spaces().find((s) => s.id === id);
    const items = super.spaceItems();
    if (!space) return items;
    const now = groupOf(space, state);
    const moves = [
      ...state.names.filter((n) => n !== now).map((n) => this.item(`Move to ${n}`, "folder", () => write(move(read(), id, n)))),
      ...(now ? [this.item(`Take out of ${now}`, "minus", () => write(move(read(), id, null)))] : []),
      this.item("New group…", "folder-plus", () => askName({ space: id })),
    ];
    moves[0].separated = true;
    return [...items.slice(0, -1), ...moves, items.at(-1)];
  }

  // The menu Herdr's class draws when it isn't a space's.
  machines() {
    const { group } = this.options;
    return [
      this.item("Rename", "square-pen", () => askName({ group })),
      this.item("New group…", "folder-plus", () => askName({})),
      { ...this.item("Remove group", "x", () => write(remove(read(), group))), separated: true },
    ];
  }
}

export default class SpaceGroups extends View {
  init(_props, cx) {
    const options = props() ?? {};
    if (options.menu === "name") {
      this.options = options;
      this.input = InputState.new({ value: options.group ?? "" });
      this.input.on("change", (_e, cx) => { this.error = null; cx.notify(); });
      this.input.on("submit", (_e, cx) => this.saveName(cx));
      this.input.focus();
    } else if (options.menu) {
      this.menu = new GroupMenu(options, cx);
    } else {
      this.list = new GroupedSpaces(cx, !checking());
      this.scroll = ScrollHandle.new();
    }
  }

  saveName(cx) {
    const { group, space } = this.options, text = this.input.value();
    const added = group ? null : add(read(), text);
    const state = group ? rename(read(), group, text) : added && (space ? move(added.state, space, added.name) : added.state);
    if (!state) {
      this.error = text.trim() ? "Another group has this name" : "Type a name";
      cx.notify();
      return;
    }
    write(state);
    closeOverlay(props().overlay);
  }

  nameDialog(t) {
    const { group } = this.options;
    const button = (id, text, primary, action) => h_flex().id(id).h(32).px(14).items_center().rounded(8).text_size(12.5).font_medium()
      .bg(primary ? t.solid : t.raised).text_color(primary ? t.solid_foreground : t.foreground)
      .cursor_pointer().hover((s) => s.opacity(0.88)).on_click(action).child(text);
    const close = () => closeOverlay(props().overlay);
    return v_flex().id("group-name").w_full().p(18).gap(14).bg(t.popover).text_color(t.foreground)
      .on_key_down((e, cx) => { if (e.key === "escape") { close(); cx.stop_propagation(); } })
      .child(div().text_size(15).font_semibold().child(group ? `Rename ${group}` : "New group"))
      .child(Input.new(this.input).h(36).px(10).rounded(9).border_1().border_color(this.error ? t.blocked : t.input).bg(t.background).text_size(13))
      .child(div().text_size(11.5).text_color(this.error ? t.blocked : t.dim)
        .child(this.error ?? "Projects inside a folder with this name join it on their own."))
      .child(h_flex().gap(8).justify_end()
        .child(button("group-cancel", "Cancel", false, close))
        .child(button("group-save", "Save", true, (_e, cx) => this.saveName(cx))));
  }

  cancelDrag(cx) {
    if (this.list.pressed === null) return;
    this.list.pressed = this.list.over = this.list.held = null;
    cx.notify();
  }

  render() {
    const t = theme();
    if (this.input) return this.nameDialog(t);
    if (this.menu) return this.menu.render(t);
    const narrow = this.width < 160;
    const rows = this.list.rows(t, narrow, spaces());
    if (this.list.activeAt !== this.revealed) {
      this.revealed = this.list.activeAt;
      if (this.revealed >= 0) this.scroll.scroll_to_item(this.revealed);
    }
    return v_flex().size_full().min_h(0).text_size(13)
      .on_size_change((size, cx) => { this.width = size.width / settings().zoom; cx.notify(); })
      .on_window_mouse_move((e, cx) => { if (e.pressed_button !== "left") this.cancelDrag(cx); })
      .child(h_flex().h(30).mt(1).px(narrow ? 0 : 16).flex_none().items_center().text_size(11.5).font_medium().text_color(t.dim)
        .when(narrow, (el) => el.justify_center()).when(!narrow, (el) => el.justify_between().child("Spaces"))
        .child(h_flex().id("new-space").size(26).flex_none().items_center().justify_center().rounded(7).cursor_pointer()
          .hover((s) => s.bg(t.hover).text_color(t.foreground)).tooltip("New space")
          .on_click(() => run("space.new")).child(icon("plus", 15))))
      .child(v_flex().id("space-groups").flex_1().min_h(0).px(narrow ? 0 : 8).overflow_y_scrollbar().mode("hover").track_scroll(this.scroll)
        .on_mouse_up("left", (_e, cx) => this.cancelDrag(cx))
        .children(rows));
  }
}
