// Run with: node --test tests/*.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseListing, visibleRows } from "../mods/explorer/tree.js";

test("explorer lists folders first and hides .git", () => {
  const folders = parseListing("/p\0f\0b.js\0/p\0d\0src\0/p\0d\0.git\0/p/src\0f\0a b.js\0");
  assert.deepEqual(visibleRows(folders, new Set(), "/p").map((r) => r.name), ["src", "b.js"]);
  assert.deepEqual(visibleRows(folders, new Set(["/p/src"]), "/p").map((r) => r.path), ["/p/src", "/p/src/a b.js", "/p/b.js"]);
});
