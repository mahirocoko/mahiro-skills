import { describe, expect, test } from "bun:test";
import { existsSync, lstatSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "fs";
import { join } from "path";

import { install } from "../src/install";
import { listInstalled } from "../src/list";
import { uninstall } from "../src/uninstall";
import { makeTempEnv } from "./helpers";

describe("uninstall", () => {
  test("removes selected installed skill and paired command while updating receipt", () => {
    const temp = makeTempEnv();

    try {
      install("opencode", "local", ["project", "recap"], false, temp.env);

      const result = uninstall("opencode", "local", ["project"], temp.env);
      const receipt = listInstalled("opencode", "local", temp.env);

      expect(result.status).toBe("uninstalled");
      expect(result.uninstalled).toEqual(["project"]);
      expect(result.receiptRemoved).toBe(false);
      expect(existsSync(join(temp.env.MAHIRO_SKILLS_CWD!, ".opencode", "skills", "project"))).toBe(false);
      expect(existsSync(join(temp.env.MAHIRO_SKILLS_CWD!, ".opencode", "commands", "project.md"))).toBe(false);
      expect(existsSync(join(temp.env.MAHIRO_SKILLS_CWD!, ".opencode", "skills", "recap"))).toBe(true);
      expect(existsSync(join(temp.env.MAHIRO_SKILLS_CWD!, ".opencode", "commands", "recap.md"))).toBe(true);
      expect(receipt?.installedSkills).toEqual(["recap"]);
      expect(receipt?.installedCommands).toEqual(["recap"]);
      expect(receipt?.targetStates?.map(({ name, kind }) => ({ name, kind }))).toEqual([
        { name: "recap", kind: "skill" },
        { name: "recap", kind: "command" },
      ]);
    } finally {
      temp.cleanup();
    }
  });

  test("removes local additions inside a receipt-recorded skill directory", () => {
    const temp = makeTempEnv();

    try {
      install("opencode", "local", ["project"], false, temp.env);
      const installed = join(temp.env.MAHIRO_SKILLS_CWD!, ".opencode", "skills", "project");
      writeFileSync(join(installed, "LOCAL.txt"), "local change\n");

      const result = uninstall("opencode", "local", ["project"], temp.env);

      expect(result.status).toBe("uninstalled");
      expect(existsSync(installed)).toBe(false);
    } finally {
      temp.cleanup();
    }
  });

  test("removes all Agy receipt-recorded aliases and deletes empty receipt", () => {
    const temp = makeTempEnv();

    try {
      install("agy", "local", ["forward"], false, temp.env);
      const receiptPath = join(temp.env.MAHIRO_SKILLS_CWD!, ".agents", ".mahiro-skills", "receipts", "local-agy.json");

      const result = uninstall("agy", "local", [], temp.env);

      expect(result.status).toBe("uninstalled");
      expect(result.uninstalled).toEqual(["forward"]);
      expect(result.receiptRemoved).toBe(true);
      expect(existsSync(join(temp.env.MAHIRO_SKILLS_CWD!, ".agents", "skills", "mh-forward"))).toBe(false);
      expect(existsSync(receiptPath)).toBe(false);
      expect(listInstalled("agy", "local", temp.env)).toBeNull();
    } finally {
      temp.cleanup();
    }
  });

  test("only removes receipt-recorded items and reports unknown requests as skipped", () => {
    const temp = makeTempEnv();

    try {
      install("letta-code", "local", ["project"], false, temp.env);

      const result = uninstall("letta-code", "local", ["project", "recap"], temp.env);

      expect(result.status).toBe("partially-uninstalled");
      expect(result.uninstalled).toEqual(["project"]);
      expect(result.skipped).toEqual([
        {
          item: "recap",
          kind: "item",
          reason: "Item 'recap' is not recorded in the letta-code (local) install receipt.",
        },
      ]);
      expect(existsSync(join(temp.env.MAHIRO_SKILLS_CWD!, ".agents", "skills", "project"))).toBe(false);
      expect(existsSync(join(temp.env.MAHIRO_SKILLS_CWD!, ".agents", "skills", "recap"))).toBe(false);
    } finally {
      temp.cleanup();
    }
  });

  test("removes selected Pi skills and retains other installed skills", () => {
    const temp = makeTempEnv();

    try {
      install("pi", "local", ["project", "recap"], false, temp.env);

      const result = uninstall("pi", "local", ["project"], temp.env);
      const receipt = listInstalled("pi", "local", temp.env);

      expect(result.status).toBe("uninstalled");
      expect(result.uninstalled).toEqual(["project"]);
      expect(existsSync(join(temp.env.MAHIRO_SKILLS_CWD!, ".pi", "skills", "project"))).toBe(false);
      expect(existsSync(join(temp.env.MAHIRO_SKILLS_CWD!, ".pi", "skills", "recap"))).toBe(true);
      expect(existsSync(join(temp.env.MAHIRO_SKILLS_CWD!, ".pi", "commands", "project.md"))).toBe(false);
      expect(receipt?.installedSkills).toEqual(["recap"]);
      expect(receipt?.installedCommands).toEqual([]);
      expect(existsSync(join(temp.env.MAHIRO_SKILLS_CWD!, ".pi", "extensions"))).toBe(false);
    } finally {
      temp.cleanup();
    }
  });

  test("removes Agy namespaced skill targets through canonical receipt names", () => {
    const temp = makeTempEnv();

    try {
      install("agy", "local", ["project", "recap"], false, temp.env);

      const result = uninstall("agy", "local", ["project"], temp.env);
      const receipt = listInstalled("agy", "local", temp.env);
      const root = join(temp.env.MAHIRO_SKILLS_CWD!, ".agents", "skills");

      expect(result.status).toBe("uninstalled");
      expect(result.uninstalled).toEqual(["project"]);
      expect(existsSync(join(root, "mh-project"))).toBe(false);
      expect(existsSync(join(root, "mh-recap"))).toBe(true);
      expect(receipt?.installedSkills).toEqual(["recap"]);
      expect(receipt?.installedCommands).toEqual([]);
    } finally {
      temp.cleanup();
    }
  });

  test("skips safely when no receipt exists", () => {
    const temp = makeTempEnv();

    try {
      const result = uninstall("cursor", "local", [], temp.env);

      expect(result.status).toBe("skipped");
      expect(result.uninstalled).toEqual([]);
      expect(result.targets).toEqual([]);
      expect(result.receiptRemoved).toBe(false);
      expect(result.skipped[0]?.reason).toBe("No install receipt found for cursor (local).");
    } finally {
      temp.cleanup();
    }
  });

  test("preserves receipt install timestamp on partial uninstall", () => {
    const temp = makeTempEnv();

    try {
      install("codex", "local", ["project", "recap"], false, temp.env);
      const receiptPath = join(temp.env.MAHIRO_SKILLS_CWD!, ".codex", ".mahiro-skills", "receipts", "local-codex.json");
      const before = JSON.parse(readFileSync(receiptPath, "utf8")) as { installedAt: string };

      uninstall("codex", "local", ["project"], temp.env);
      const after = JSON.parse(readFileSync(receiptPath, "utf8")) as { installedAt: string };

      expect(after.installedAt).toBe(before.installedAt);
    } finally {
      temp.cleanup();
    }
  });

  test("unlinks a skill symlink without mutating the legacy target", () => {
    const temp = makeTempEnv();

    try {
      install("letta-code", "global", ["project"], false, temp.env);
      const installed = join(temp.env.MAHIRO_SKILLS_HOME!, ".letta", "skills", "project");
      const legacy = join(temp.env.MAHIRO_SKILLS_HOME!, ".agents", "skills", "project");
      const marker = join(legacy, "LEGACY.txt");
      rmSync(installed, { recursive: true, force: true });
      mkdirSync(legacy, { recursive: true });
      writeFileSync(marker, "legacy-target\n");
      symlinkSync(legacy, installed);

      const result = uninstall("letta-code", "global", ["project"], temp.env);

      expect(result.uninstalled).toEqual(["project"]);
      expect(existsSync(installed)).toBe(false);
      expect(lstatSync(legacy).isDirectory()).toBe(true);
      expect(readFileSync(marker, "utf8")).toBe("legacy-target\n");
    } finally {
      temp.cleanup();
    }
  });
});
