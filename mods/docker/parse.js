// Reads `docker ps -a --format '{{json .}}'`: one container per line, grouped by Compose project.
export function parseContainers(stdout) {
  return stdout.split("\n").filter(Boolean).map((line) => {
    const c = JSON.parse(line), label = (key) => new RegExp(`(?:^|,)com\\.docker\\.compose\\.${key}=([^,]*)`).exec(c.Labels)?.[1];
    // The same port is listed once for IPv4 and once for IPv6.
    const ports = [...new Set([...c.Ports.matchAll(/:(\d+(?:-\d+)?)->/g)].map((m) => m[1]))];
    return {
      id: c.ID, name: label("service") || c.Names, project: label("project") || "Other", status: c.Status, ports,
      running: c.State === "running",
      health: c.State === "restarting" || /unhealthy/.test(c.Status) ? "bad" : /health: starting/.test(c.Status) ? "starting" : "ok",
    };
  }).sort((a, b) => (a.project === "Other") - (b.project === "Other") || a.project.localeCompare(b.project) || a.name.localeCompare(b.name));
}
