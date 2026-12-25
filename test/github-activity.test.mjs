import test from "node:test";
import assert from "node:assert/strict";
import { publicCommit } from "../src/lib/github-activity.js";

const item = {
  repository: { full_name: "owner/project", private: false },
  sha: "a".repeat(40),
  commit: { message: "Subject\nBody", committer: { date: "2026-12-25T01:00:00Z", email: "hidden" } },
};

test("only public display fields and the first line are exposed", () => {
  assert.deepEqual(publicCommit(item), {
    repo: "owner/project", message: "Subject", date: item.commit.committer.date, sha: item.sha,
  });
});

test("missing, private and malformed results are hidden", () => {
  assert.equal(publicCommit(undefined), null);
  assert.equal(publicCommit({ ...item, repository: { ...item.repository, private: true } }), null);
  assert.equal(publicCommit({ ...item, sha: "invalid" }), null);
});
