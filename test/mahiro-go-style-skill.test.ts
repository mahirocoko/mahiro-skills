import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "fs";
import { join } from "path";

import { install } from "../src/install";
import { createPlan } from "../src/plan";
import { getRepoManifest } from "../src/repo";
import { makeTempEnv } from "./helpers";

const repoRoot = join(import.meta.dir, "..");
const skillName = "mahiro-go-style";
const skillRoot = join(repoRoot, "skills", skillName);

describe("mahiro-go-style skill", () => {
  test("ships the Go lens as a discoverable skill and command", () => {
    const manifest = getRepoManifest(repoRoot);
    const skill = manifest.skills.find((entry) => entry.name === skillName);

    expect(skill).toMatchObject({
      frontmatterName: skillName,
      hasSkillFile: true,
      hasMarkdownCommand: true,
      inDefaultBundle: true,
    });
    expect(manifest.defaultBundle?.commands).toContain(skillName);
    expect(readFileSync(join(repoRoot, "commands", `${skillName}.md`), "utf8")).toContain(
      'skill: "mahiro-go-style"',
    );
  });

  test("keeps every bundled lens reachable from the hub", () => {
    const hub = readFileSync(join(skillRoot, "SKILL.md"), "utf8");
    const links = [...hub.matchAll(/\]\(references\/([a-z-]+\.md)\)/g)]
      .map((match) => match[1])
      .sort();
    const references = readdirSync(join(skillRoot, "references")).sort();

    expect(links.length).toBeGreaterThan(0);
    expect(links).toEqual(references);
    expect(hub).toContain("(PROJECT-GUIDE.md)");
  });

  test("copies the project guide and its runnable example to an isolated Pi skill", () => {
    const temp = makeTempEnv();
    try {
      const plan = createPlan("pi", "local", [skillName], temp.env);
      const target = plan.skills[0]?.target;
      if (!target) throw new Error("Expected a Pi skill target.");

      install("pi", "local", [skillName], false, temp.env);
      const files = [
        "PROJECT-GUIDE.md",
        ...readdirSync(join(skillRoot, "references")).map((name) => `references/${name}`),
        ...readdirSync(join(skillRoot, "examples/catalog"), { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map((entry) => `${entry.parentPath}/${entry.name}`.slice(skillRoot.length + 1)),
      ];
      expect(files).toContain("examples/catalog/go.mod");
      expect(files).toContain("examples/catalog/db/outbox-example.sql");
      for (const file of files) {
        expect(readFileSync(join(target, file))).toEqual(readFileSync(join(skillRoot, file)));
      }
    } finally {
      temp.cleanup();
    }
  });
});
