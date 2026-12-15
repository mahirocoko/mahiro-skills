import { describe, expect, test } from "bun:test";
import { mkdirSync, readFileSync, readlinkSync, writeFileSync } from "fs";
import { join } from "path";
import { makeTempEnv } from "./helpers";

function readRepoFile(...segments: string[]) {
  return readFileSync(join(import.meta.dir, "..", ...segments), "utf8");
}

describe("learn and project skill contracts", () => {
  test("learn keeps the Agy built-in command while documenting the namespaced Agy alias", () => {
    const skill = readRepoFile("skills", "learn", "SKILL.md");

    expect(skill).toContain("disable-slash-command: true");
    expect(skill).toContain("adapter-installed user-only `/mh-learn` skill alias");
    expect(skill).not.toContain("Gemini CLI");
    expect(skill).not.toContain("TOML command");
  });

  test("learn skill uses repo-root-first .agent-state paths", () => {
    const skill = readRepoFile("skills", "learn", "SKILL.md");

    expect(skill).toContain('REPO_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"');
    expect(skill).toContain('AGENT_STATE_DIR="${AGENT_STATE_DIR:-$REPO_ROOT/.agent-state}"');
    expect(skill).toContain(".agent-state/learn/$OWNER/$REPO/[TODAY]/[TIME]_*.md");
    expect(skill).toContain(".agent-state/learn/**/origin");
    expect(skill).not.toContain("ψ/learn/");
  });

  test("project skill documents split learn/incubate layouts under .agent-state", () => {
    const skill = readRepoFile("skills", "project", "SKILL.md");

    expect(skill).toContain('LEARN_DIR="$AGENT_STATE_DIR/learn"');
    expect(skill).toContain('INCUBATE_DIR="$AGENT_STATE_DIR/incubate"');
    expect(skill).toContain("$LEARN_DIR/<owner>/<repo>/origin");
    expect(skill).toContain("$INCUBATE_DIR/<owner>/<repo>");
    expect(skill).not.toContain("ψ/incubate");
  });

  test("project helpers resolve repo root and local state explicitly", () => {
    const utils = readRepoFile("skills", "project", "scripts", "utils.ts");
    const learnScript = readRepoFile("skills", "project", "scripts", "learn.ts");

    expect(utils).toContain('["git", "rev-parse", "--show-toplevel"]');
    expect(utils).toContain('["ghq", "root"]');
    expect(utils).toContain("learnOriginsFile");
    expect(learnScript).toContain('const originPath = join(repoDir, "origin")');
  });

  test("tracking reuses an exact checkout and preserves conflicting paths", () => {
    const temp = makeTempEnv();
    try {
      const source = join(temp.root, "other-root", "github.com", "example", "repo");
      const state = join(temp.root, "state");
      mkdirSync(source, { recursive: true });
      writeFileSync(join(temp.root, "ghq"), `#!/bin/sh
if [ "$*" = "list -p" ]; then
  echo "$SOURCE"
  echo "/another/github.com/other/repo"
  exit 0
fi
[ "$*" = "list -p -e github.com/example/repo" ] || exit 2
echo "$SOURCE"
`, { mode: 0o755 });
      const track = (action: string, ...args: string[]) => Bun.spawnSync([
        process.execPath, join(import.meta.dir, "..", "skills", "project", "scripts", action + ".ts"),
        ...(args.length ? args : ["https://github.com/example/repo.git/"]),
      ], {
        env: { PATH: temp.root, SOURCE: source, REPO_ROOT: temp.root, AGENT_STATE_DIR: state },
      });

      expect(track("learn").exitCode).toBe(0);
      expect(track("learn").exitCode).toBe(0);
      expect(readlinkSync(join(state, "learn/example/repo/origin"))).toBe(source);
      expect(readFileSync(join(state, "learn/.origins"), "utf8")).toBe("example/repo\n");
      expect(track("incubate", "repo").stderr.toString()).toContain("No unique GitHub checkout");
      expect(track("learn", "https://github.com/example/repo/issues/3").exitCode).not.toBe(0);
      expect(track("incubate", "https://example.org/example/repo").stderr.toString()).toContain("Expected a GitHub repository");
      expect(track("incubate").exitCode).toBe(0);
      const occupied = join(state, "incubate/example/repo");
      expect(track("reunion", "example/repo").exitCode).toBe(0);
      expect(track("offload", "example/repo").exitCode).not.toBe(0);
      expect(readlinkSync(occupied)).toBe(source);
      expect(track("offload", "example/repo", "incubate").exitCode).toBe(0);
      expect(readlinkSync(join(state, "learn/example/repo/origin"))).toBe(source);
      writeFileSync(occupied, "keep");
      expect(track("incubate").exitCode).not.toBe(0);
      expect(readFileSync(occupied, "utf8")).toBe("keep");
    } finally {
      temp.cleanup();
    }
  });
});
