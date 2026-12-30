// Linux hands out ports from here up to clients and helpers, so they are rarely dev servers.
const EPHEMERAL = 32768;

// Reads `ss -ltnpH`. Only our own processes carry a pid, so system services drop out.
export function parseListeners(stdout) {
  const byPort = new Map();
  for (const line of stdout.split("\n")) {
    const port = Number(line.trim().split(/\s+/)[3]?.split(":").pop());
    const owner = /users:\(\("([^"]+)",pid=(\d+)/.exec(line);
    if (owner && port < EPHEMERAL && !byPort.has(port)) byPort.set(port, { port, name: owner[1], pid: owner[2] });
  }
  return [...byPort.values()].sort((a, b) => a.port - b.port);
}

// Adds each server's folder from "pid path" lines, and drops apps that don't run in a project folder.
export function inProjects(servers, stdout, home) {
  const folders = new Map(stdout.split("\n").map((line) => [line.split(" ", 1)[0], line.slice(line.indexOf(" ") + 1)]));
  return servers
    .map((server) => ({ ...server, folder: folders.get(server.pid) ?? "" }))
    .filter((server) => server.folder.startsWith(`${home}/`));
}
