// The icon rail on the right: opens one side panel at a time.
import { View, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { layout, nextCommand, run, setShared, shared, theme } from "herdr";

const PANELS = [
  { id: "explorer", label: "Explorer", icon: "mods/files/folder.svg" },
  { id: "changes", label: "Changes", icon: "mods/changes/changes.svg" },
  { id: "servers", label: "Servers", icon: "mods/activity/servers.svg" },
  { id: "pulls", label: "Pull requests", icon: "mods/activity/pulls.svg" },
];

function find(node, id) {
  if (!node || node.id === id) return node;
  for (const child of node.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

function openPanel() {
  const side = find(layout(), "side");
  return side && !side.hidden ? side.active : null;
}

function toggle(id) {
  if (openPanel() === id) return run("layout.hide", { id: "side" });
  run("layout.select", { stack: "side", child: id });
  run("layout.show", { id: "side" });
}

export default class Activity extends View {
  init(_props, cx) {
    cx.spawn(async () => {
      for (;;) {
        const command = await nextCommand();
        if (PANELS.some((p) => p.id === command)) toggle(command);
      }
    });
  }

  render() {
    const t = theme(), open = openPanel();
    // Panels read this so they only poll while they are on screen.
    if ((shared("tokyo.panel") ?? null) !== open) setShared("tokyo.panel", open);
    return v_flex().size_full().bg(t.chrome).items_center().pt(6).gap(4).children(
      PANELS.map((p) =>
        h_flex().id(p.id).size(34).items_center().justify_center().rounded(7).cursor_pointer()
          .accessibility_label(p.label).tooltip(p.label)
          .text_color(open === p.id ? t.accent : t.dim)
          .when(open === p.id, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .on_click(() => toggle(p.id))
          .child(svg(p.icon).size(18))));
  }
}
