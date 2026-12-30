export const QUERY = `query {
  search(query: "is:pr is:open author:@me archived:false sort:updated-desc", type: ISSUE, first: 50) {
    nodes {
      ... on PullRequest {
        number title url isDraft
        repository { nameWithOwner }
        commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }
      }
    }
  }
}`;

const CHECKS = { SUCCESS: "passing", FAILURE: "failing", ERROR: "failing", PENDING: "running", EXPECTED: "running" };

export function parsePulls(stdout) {
  return JSON.parse(stdout).data.search.nodes.filter((pull) => pull?.url).map((pull) => ({
    number: pull.number,
    title: pull.title,
    url: pull.url,
    draft: pull.isDraft,
    repo: pull.repository.nameWithOwner,
    checks: CHECKS[pull.commits.nodes[0]?.commit.statusCheckRollup?.state] ?? "no checks",
  }));
}
