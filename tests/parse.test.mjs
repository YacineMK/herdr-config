// Run with: node --test tests/*.test.mjs
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { parseContainers } from "../mods/docker/parse.js";
import { iconFor } from "../mods/explorer/icons.js";
import { parseListing, parseMarks, visibleRows } from "../mods/explorer/tree.js";
import { coverFile, parsePlayers, parseTrack, pickTrack } from "../mods/playing/parse.js";
import { parsePulls } from "../mods/pulls/parse.js";
import { inProjects, parseListeners } from "../mods/servers/parse.js";

test("explorer lists folders first and hides .git", () => {
  const folders = parseListing("/p\0f\0b.js\0/p\0d\0src\0/p\0d\0.git\0/p/src\0f\0a b.js\0");
  assert.deepEqual(visibleRows(folders, new Set(), "/p").map((r) => r.name), ["src", "b.js"]);
  assert.deepEqual(visibleRows(folders, new Set(["/p/src"]), "/p").map((r) => r.path), ["/p/src", "/p/src/a b.js", "/p/b.js"]);
});

test("explorer marks changed files and the folders above them", () => {
  const marks = parseMarks("/p\n M src/a b.js\0?? src/new/c.js\0UU d.js\0");
  assert.deepEqual([...marks], [["/p/src/a b.js", "M"], ["/p/src", "M"], ["/p/src/new/c.js", "U"], ["/p/src/new", "U"], ["/p/d.js", "!"]]);
  assert.equal(parseMarks("").size, 0);
});

test("explorer icons match names, long endings and folders", () => {
  const icon = (name, dir = false, open = false) => iconFor({ name, dir }, open).split("/").pop();
  assert.equal(icon("a.test.js"), "test-js.svg");
  assert.equal(icon("Dockerfile"), "docker.svg");
  assert.equal(icon("constructor"), "file.svg");
  assert.equal(icon("src", true, true), "folder-src-open.svg");
  assert.equal(icon("whatever", true), "folder.svg");
  for (const name of ["main.go", "app.py", "a.ts", "b.sql", "c.yaml", "d.json", "e.sh", "f.rs", "go.mod", "x.unknown"]) {
    assert.ok(existsSync(new URL(`../${iconFor({ name, dir: false })}`, import.meta.url)), name);
  }
});

test("servers keep one row per port and only project processes", () => {
  const listening = parseListeners([
    'LISTEN 0 511 127.0.0.1:5173 0.0.0.0:* users:(("node",pid=10,fd=20))',
    'LISTEN 0 511 [::1]:5173 [::]:* users:(("node",pid=10,fd=21))',
    'LISTEN 0 511 127.0.0.1:6463 0.0.0.0:* users:(("Discord",pid=11,fd=41))',
    'LISTEN 0 512 127.0.0.1:38265 0.0.0.0:* users:(("claude",pid=12,fd=30))',
    "LISTEN 0 4096 127.0.0.54:53 0.0.0.0:*",
  ].join("\n"));
  assert.deepEqual(listening.map((s) => s.port), [5173, 6463]);
  assert.deepEqual(inProjects(listening, "10 /home/me/my app\n11 /home/me\n", "/home/me"), [
    { port: 5173, name: "node", pid: "10", folder: "/home/me/my app" },
  ]);
});

test("pulls map check states and survive missing ones", () => {
  const pull = (number, rollup) => ({
    number, title: "t", url: `u${number}`, isDraft: false,
    repository: { nameWithOwner: "me/repo" },
    commits: { nodes: [{ commit: { statusCheckRollup: rollup } }] },
  });
  const nodes = [pull(1, { state: "FAILURE" }), pull(2, null), {}];
  assert.deepEqual(parsePulls(JSON.stringify({ data: { search: { nodes } } })).map((p) => p.checks), ["failing", "no checks"]);
});

test("docker groups by project and reads ports and health", () => {
  const line = (ID, Names, State, Status, Ports, Labels) => JSON.stringify({ ID, Names, State, Status, Ports, Labels });
  const list = parseContainers([
    line("1", "solo", "exited", "Exited (0) 2 days ago", "", ""),
    line("2", "app-db-1", "running", "Up 2 hours (unhealthy)", "0.0.0.0:5432->5432/tcp, [::]:5432->5432/tcp, 9000/tcp",
      "com.docker.compose.project.working_dir=/x,com.docker.compose.project=app,com.docker.compose.service=db"),
  ].join("\n") + "\n");
  assert.deepEqual(list.map((c) => [c.name, c.project, c.running, c.health, c.ports]), [
    ["db", "app", true, "bad", ["5432"]], ["solo", "Other", false, "ok", []],
  ]);
});

test("playing finds the player that matters", () => {
  const firefox = "org.mpris.MediaPlayer2.firefox.instance_1", spotify = "org.mpris.MediaPlayer2.spotify";
  assert.deepEqual(parsePlayers(JSON.stringify({ data: [["org.a", firefox, spotify]] })), [firefox, spotify]);
  const track = (player, status, metadata) => parseTrack(player, `${JSON.stringify({ data: status })}\n${JSON.stringify({ data: metadata })}\n`);
  const video = track(firefox, "Paused", { "xesam:title": { data: "Video" }, "xesam:url": { data: "https://www.youtube.com/watch?v=1" } });
  const song = track(spotify, "Playing", { "xesam:title": { data: "Song" }, "xesam:artist": { data: ["A", "B"] } });
  assert.deepEqual([video.source, song.source, song.artist], ["youtube", "spotify", "A, B"]);
  assert.equal(pickTrack([video, song], firefox).title, "Song");
  assert.equal(pickTrack([video, { ...song, playing: false }], spotify).title, "Song");
  assert.equal(pickTrack([track(firefox, "Stopped", {})], null), null);
});

test("covers get a safe name of their own", () => {
  assert.match(coverFile("file:///tmp/a b/5382_5.png"), /^[0-9a-f]+\.png$/);
  assert.match(coverFile("https://i.scdn.co/image/ab67616d"), /^[0-9a-f]+\.jpg$/);
  assert.notEqual(coverFile("https://a/1"), coverFile("https://a/2"));
  assert.equal(coverFile("data:image/png;base64,xx"), null);
  assert.equal(coverFile(""), null);
});
