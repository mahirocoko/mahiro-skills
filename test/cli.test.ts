import { describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

import { makeTempEnv } from "./helpers";

function runCli(args: string[], env: NodeJS.ProcessEnv) {
  const repoRoot = join(import.meta.dir, "..");
  return Bun.spawnSync(["bun", "./src/cli.ts", ...args], {
    cwd: repoRoot,
    env,
  });
}

function parseJson(stdout: Uint8Array) {
  return JSON.parse(new TextDecoder().decode(stdout));
}

function makeTemplateRepo() {
  const repoRoot = mkdtempSync(join(tmpdir(), "mahiro-skills-cli-new-"));
  mkdirSync(join(repoRoot, "template"), { recursive: true });
  mkdirSync(join(repoRoot, "skills"), { recursive: true });
  writeFileSync(join(repoRoot, "template", "SKILL.md.template"), `---\nname: template\ndescription: Human-readable skill scaffold.\n---\n\n# /template - Skill Template\n`);

  return {
    repoRoot,
    env: {
      ...process.env,
      MAHIRO_SKILLS_REPO_ROOT: repoRoot,
    },
    cleanup() {
      rmSync(repoRoot, { recursive: true, force: true });
    },
  };
}

describe("cli", () => {
  test("supports repeated --agent flags for batch plan output", () => {
    const temp = makeTempEnv();

    try {
      const result = runCli(["plan", "project", "--agent", "cursor", "--agent", "agy", "--scope", "local"], temp.env);

      expect(result.exitCode).toBe(0);
      const payload = parseJson(result.stdout) as Array<{ agent: string; requested: string[] }>;
      expect(Array.isArray(payload)).toBe(true);
      expect(payload.map((entry) => entry.agent)).toEqual(["cursor", "agy"]);
      expect(payload.every((entry) => entry.requested.includes("project"))).toBe(true);
    } finally {
      temp.cleanup();
    }
  });

  test("supports comma-separated --agent values for batch list output", () => {
    const temp = makeTempEnv();

    try {
      const installResult = runCli(["install", "project", "--agent", "cursor,agy", "--scope", "local"], temp.env);
      expect(installResult.exitCode).toBe(0);

      const listResult = runCli(["list", "--agent", "cursor,agy", "--scope", "local"], temp.env);
      expect(listResult.exitCode).toBe(0);

      const payload = parseJson(listResult.stdout) as Array<{ agent: string; installedSkills: string[] }>;
      expect(Array.isArray(payload)).toBe(true);
      expect(payload.map((entry) => entry.agent)).toEqual(["cursor", "agy"]);
      expect(payload.every((entry) => entry.installedSkills.includes("project"))).toBe(true);
    } finally {
      temp.cleanup();
    }
  });

  test("default all-agent installs the complete canonical catalog", () => {
    const temp = makeTempEnv();

    try {
      const installResult = runCli(["install", "--agent", "all", "--scope", "global"], temp.env);
      expect(installResult.exitCode).toBe(0);

      const listResult = runCli(["list", "--agent", "all", "--scope", "global"], temp.env);

      expect(listResult.exitCode).toBe(0);
      const payload = parseJson(listResult.stdout) as Array<{ agent: string; installedSkills: string[]; installedCommands: string[] }>;
      const skillsOnlyAgents = new Set(["agy", "letta-code", "pi"]);
      expect(payload.length).toBe(7);
      expect(payload.every((entry) => entry.installedSkills.length === 24 && entry.installedSkills.includes("thai-writer") && entry.installedSkills.includes("art-direction"))).toBe(true);
      expect(payload.every((entry) => entry.installedSkills.includes("mahiro-go-style"))).toBe(true);
      expect(payload.every((entry) => entry.installedSkills.includes("skill-doctor"))).toBe(true);
      expect(payload.every((entry) => entry.installedSkills.includes("asset-designer"))).toBe(true);
      expect(payload.every((entry) => entry.installedSkills.includes("review-comment"))).toBe(true);
      expect(payload.every((entry) => entry.installedSkills.includes("creating-character-ip"))).toBe(true);
      expect(payload.every((entry) => entry.installedSkills.includes("auditing-context-contracts"))).toBe(true);
      expect(payload.every((entry) => entry.installedSkills.includes("motion-design"))).toBe(true);
      expect(payload.every((entry) => entry.installedSkills.includes("studying-codrops"))).toBe(true);
      expect(payload.find((entry) => entry.agent === "letta-code")?.installedCommands).not.toContain("motion-design");
      expect(payload.find((entry) => entry.agent === "letta-code")?.installedCommands).not.toContain("studying-codrops");
      expect(payload.find((entry) => entry.agent === "pi")?.installedCommands).toEqual([]);
      expect(payload.find((entry) => entry.agent === "agy")?.installedCommands).toEqual([]);
      expect(payload.filter((entry) => !skillsOnlyAgents.has(entry.agent)).every((entry) => entry.installedCommands.includes("motion-design"))).toBe(true);
      expect(payload.filter((entry) => !skillsOnlyAgents.has(entry.agent)).every((entry) => entry.installedCommands.includes("studying-codrops"))).toBe(true);
      expect(payload.filter((entry) => !skillsOnlyAgents.has(entry.agent)).every((entry) => entry.installedCommands.includes("creating-character-ip"))).toBe(true);
      expect(payload.filter((entry) => !skillsOnlyAgents.has(entry.agent)).every((entry) => entry.installedCommands.includes("asset-designer"))).toBe(true);
    } finally {
      temp.cleanup();
    }
  });

  test("supports uninstall for all agents in one scope", () => {
    const temp = makeTempEnv();

    try {
      const installResult = runCli(["install", "project", "--agent", "cursor,agy,letta-code,pi", "--scope", "local"], temp.env);
      expect(installResult.exitCode).toBe(0);

      const uninstallResult = runCli(["uninstall", "project", "--agent", "all", "--scope", "local"], temp.env);
      expect(uninstallResult.exitCode).toBe(0);

      const payload = parseJson(uninstallResult.stdout) as Array<{ agent: string; status: string; uninstalled: string[] }>;
      expect(payload).toHaveLength(7);
      expect(payload.map((entry) => entry.agent)).toEqual(["opencode", "claude-code", "cursor", "agy", "codex", "letta-code", "pi"]);
      expect(payload.find((entry) => entry.agent === "cursor")?.uninstalled).toEqual(["project"]);
      expect(payload.find((entry) => entry.agent === "agy")?.uninstalled).toEqual(["project"]);
      expect(payload.find((entry) => entry.agent === "letta-code")?.uninstalled).toEqual(["project"]);
      expect(payload.find((entry) => entry.agent === "pi")?.uninstalled).toEqual(["project"]);
      expect(payload.find((entry) => entry.agent === "opencode")?.status).toBe("skipped");
    } finally {
      temp.cleanup();
    }
  });

  test("rejects the retired Gemini CLI adapter", () => {
    const temp = makeTempEnv();

    try {
      const result = runCli(["plan", "project", "--agent", "gemini", "--scope", "local"], temp.env);

      expect(result.exitCode).toBe(1);
      expect(new TextDecoder().decode(result.stderr)).toContain("Unsupported agent 'gemini'.");
    } finally {
      temp.cleanup();
    }
  });

  test("supports Letta Code in the direct CLI surface", () => {
    const temp = makeTempEnv();

    try {
      const result = runCli(["plan", "project", "--agent", "letta-code", "--scope", "local"], temp.env);

      expect(result.exitCode).toBe(0);
      const payload = parseJson(result.stdout) as { agent: string; root: string; skills: Array<{ name: string }>; commands: Array<{ name: string }> };
      expect(payload.agent).toBe("letta-code");
      expect(payload.root.endsWith(".agents")).toBe(true);
      expect(payload.skills.map((entry) => entry.name)).toEqual(["project"]);
      expect(payload.commands).toEqual([]);
    } finally {
      temp.cleanup();
    }
  });

  test("supports Agy namespaced skills in the direct CLI surface", () => {
    const temp = makeTempEnv();

    try {
      const result = runCli(["plan", "learn", "--agent", "agy", "--scope", "global"], temp.env);

      expect(result.exitCode).toBe(0);
      const payload = parseJson(result.stdout) as { agent: string; root: string; skills: Array<{ name: string; target: string }>; commands: unknown[] };
      expect(payload.agent).toBe("agy");
      expect(payload.root).toBe(join(temp.env.MAHIRO_SKILLS_HOME!, ".gemini", "config"));
      expect(payload.skills).toEqual([
        expect.objectContaining({
          name: "learn",
          target: join(temp.env.MAHIRO_SKILLS_HOME!, ".gemini", "config", "skills", "mh-learn"),
        }),
      ]);
      expect(payload.commands).toEqual([]);
    } finally {
      temp.cleanup();
    }
  });

  test("supports codex in the direct CLI surface", () => {
    const temp = makeTempEnv();

    try {
      const result = runCli(["plan", "project", "--agent", "codex", "--scope", "local"], temp.env);

      expect(result.exitCode).toBe(0);
      const payload = parseJson(result.stdout) as { agent: string; root: string; skills: Array<{ name: string }>; commands: Array<{ name: string }> };
      expect(payload.agent).toBe("codex");
      expect(payload.root.endsWith(".codex")).toBe(true);
      expect(payload.skills.map((entry) => entry.name)).toEqual(["project"]);
      expect(payload.commands.map((entry) => entry.name)).toEqual(["project"]);
    } finally {
      temp.cleanup();
    }
  });

  test("supports Pi skills-only direct CLI plans", () => {
    const temp = makeTempEnv();

    try {
      const result = runCli(["plan", "project", "--agent", "pi", "--scope", "local"], temp.env);

      expect(result.exitCode).toBe(0);
      const payload = parseJson(result.stdout) as { agent: string; root: string; skills: Array<{ name: string }>; commands: Array<{ name: string }> };
      expect(payload.agent).toBe("pi");
      expect(payload.root.endsWith(".pi")).toBe(true);
      expect(payload.skills.map((entry) => entry.name)).toEqual(["project"]);
      expect(payload.commands).toEqual([]);
    } finally {
      temp.cleanup();
    }
  });

  test("prints a repo skill manifest without requiring agent or scope", () => {
    const temp = makeTempEnv();

    try {
      const result = runCli(["manifest", "--json"], temp.env);

      expect(result.exitCode).toBe(0);
      const payload = parseJson(result.stdout) as { type: string; skills: Array<{ name: string }>; commands: string[]; gaps: unknown[] };
      expect(payload.type).toBe("manifest");
      expect(payload.skills.some((entry) => entry.name === "project")).toBe(true);
      expect(payload.commands).toContain("project");
      expect(Array.isArray(payload.gaps)).toBe(true);
    } finally {
      temp.cleanup();
    }
  });

  test("searches the repo skill catalog without requiring agent or scope", () => {
    const temp = makeTempEnv();

    try {
      const result = runCli(["search", "repo", "--json"], temp.env);

      expect(result.exitCode).toBe(0);
      const payload = parseJson(result.stdout) as { type: string; query: string; results: Array<{ name: string }> };
      expect(payload.type).toBe("search");
      expect(payload.query).toBe("repo");
      expect(payload.results.some((entry) => entry.name === "project")).toBe(true);
    } finally {
      temp.cleanup();
    }
  });

  test("prints repo inventory gaps without requiring agent or scope", () => {
    const temp = makeTempEnv();

    try {
      const result = runCli(["gaps", "--json"], temp.env);

      expect(result.exitCode).toBe(0);
      const payload = parseJson(result.stdout) as { type: string; ok: boolean; gaps: Array<{ code: string; item: string; severity: string; detail: string }> };
      expect(payload.type).toBe("gaps");
      expect(payload.ok).toBe(true);
      expect(payload.gaps).toEqual([]);
    } finally {
      temp.cleanup();
    }
  });

  test("audits only consented exact synthetic transcript files without adapter flags", () => {
    const temp = makeTempEnv();

    try {
      const transcriptDirectory = join(temp.env.MAHIRO_SKILLS_HOME!, ".letta", "lc-local-backend", "conversations", "sample");
      mkdirSync(transcriptDirectory, { recursive: true });
      writeFileSync(
        join(transcriptDirectory, "messages.jsonl"),
        `${JSON.stringify({
          type: "message",
          timestamp: "2026-07-10T12:00:00.000Z",
          message: {
            metadata: { agent_id: "agent-a", conversation_id: "conversation-a" },
            content: [{ type: "toolCall", name: "Skill", arguments: { skill: "recap" } }],
          },
        })}\n`,
      );

      const result = runCli(["audit", "--allow-transcript-read", "--transcript-file", join(transcriptDirectory, "messages.jsonl"), "--agent-id", "agent-a", "--json"], temp.env);

      expect(result.exitCode).toBe(0);
      const payload = parseJson(result.stdout) as { type: string; totalInvocations: number; observedSkills: Array<{ name: string }> };
      expect(payload.type).toBe("skill-usage-audit");
      expect(payload.totalInvocations).toBe(1);
      expect(payload.observedSkills).toEqual([expect.objectContaining({ name: "recap" })]);
    } finally {
      temp.cleanup();
    }
  });

  test("audit rejects installer selectors and missing consent; help never requests transcript IO", () => {
    const temp = makeTempEnv();
    try {
      for (const args of [
        ["--agent", "letta-code", "--scope", "global"],
        ["--scope", "local"],
        ["--data-dir", temp.root],
        ["--agent-id", "synthetic-agent"],
      ]) {
        const result = runCli(["audit", ...args], temp.env);
        expect(result.exitCode).toBe(1);
        const stderr = new TextDecoder().decode(result.stderr);
        expect(stderr).toContain("transcript");
        expect(stderr).toContain("list --agent <adapter> --scope <local|global>");
        expect(stderr).toContain("plan <skill...> --agent <adapter> --scope <local|global>");
      }
      const help = runCli(["audit", "--help"], temp.env);
      expect(help.exitCode).toBe(0);
      expect(new TextDecoder().decode(help.stdout)).toContain("No directory recursion or implicit HOME scope");
      expect(runCli(["list", "--agent", "letta-code", "--scope", "global"], temp.env).exitCode).toBe(0);
      expect(runCli(["plan", "asset-designer", "--agent", "letta-code", "--scope", "global"], temp.env).exitCode).toBe(0);
    } finally {
      temp.cleanup();
    }
  });

  test("creates a skill from template without requiring agent or scope", () => {
    const temp = makeTemplateRepo();

    try {
      const result = runCli(["new", "sample-skill", "--copy-template", "--json"], temp.env);

      expect(result.exitCode).toBe(0);
      const payload = parseJson(result.stdout) as { type: string; name: string; files: string[]; nextSteps: string[] };
      expect(payload.type).toBe("new-skill");
      expect(payload.name).toBe("sample-skill");
      expect(payload.files).toEqual(["SKILL.md"]);
      expect(payload.nextSteps.some((step) => step.includes("commands/sample-skill.md"))).toBe(true);
      expect(readFileSync(join(temp.repoRoot, "skills", "sample-skill", "SKILL.md"), "utf8")).toContain("name: sample-skill");
    } finally {
      temp.cleanup();
    }
  });

  test("requires --copy-template for new skill scaffolding", () => {
    const temp = makeTemplateRepo();

    try {
      const result = runCli(["new", "sample-skill", "--json"], temp.env);

      expect(result.exitCode).toBe(1);
      expect(new TextDecoder().decode(result.stderr)).toContain("Missing required flag --copy-template");
    } finally {
      temp.cleanup();
    }
  });
});
