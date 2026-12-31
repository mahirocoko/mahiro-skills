import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { getInventoryGaps, getSkillCatalog, parseSkillFrontmatter } from "../src/repo";

const root = join(import.meta.dir, "..");
const skillRoot = join(root, "skills", "mahiro-unslop");
const read = (file: string) => readFileSync(join(skillRoot, file), "utf8");
const listFiles = (directory: string): string[] =>
  readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? listFiles(path) : [relative(skillRoot, path)];
  });

describe("mahiro-unslop", () => {
  test("routes UX and content without packaging design or code review tools", () => {
    const skill = read("SKILL.md");
    const metadata = parseSkillFrontmatter(skill);
    expect(metadata.name).toBe("mahiro-unslop");
    expect(metadata.description!.length).toBeLessThanOrEqual(1024);
    for (const trigger of ["UX", "content", "unslop", "anti-slop", "hand off to art-direction", "ordinary implementation"]) {
      expect(metadata.description).toContain(trigger);
    }
    const links = [...skill.matchAll(/\]\((references\/[^)]+\.md)\)/g)].map((match) => match[1]);
    expect(links.sort()).toEqual([
      "references/interface-copy.md",
      "references/prose.md",
      "references/provenance.md",
      "references/ux.md",
    ]);
    for (const link of links) expect(existsSync(join(skillRoot, link))).toBe(true);
    expect(listFiles(skillRoot).sort()).toEqual(["SKILL.md", "THIRD-PARTY-NOTICES", ...links]);
    expect(skill).toContain("Audit-only means no edits");
    expect(skill).toContain("No-change remains a complete result");
    expect(skill).toContain("A copy edit does not authorize a workflow change");
    expect(skill).toContain("hand it off to `art-direction` (when installed)");
    const ux = read("references/ux.md");
    expect(ux).toContain("recovery");
    expect(ux).toContain("keyboard access");
    expect(ux).toContain("unverified");
  });

  test("protects exact prose no-op and behavior-sensitive interface contracts", () => {
    const prose = read("references/prose.md");
    const copy = read("references/interface-copy.md");
    expect(prose).toContain("Copy every other sentence byte-for-byte");
    expect(prose).toContain("With no findings, return the source exactly");
    expect(prose).toContain("Punctuation, cadence, vocabulary and structure alone");
    expect(prose).toContain("No upstream scanners, scoring system or preset is required");
    expect(prose).toContain("Preserve force-bearing");
    expect(copy).toContain("Inventory before polishing");
    expect(copy).toContain("adding undo, confirmation or typed-name guards");
    expect(copy).toContain("is a behavior change");
    expect(copy).toContain("Preserve keys,");
    expect(copy).toContain("Not verified");
  });

  test("style review respects creative intent and checks observed behavior", () => {
    const style = (file: string) => readFileSync(join(root, "skills/mahiro-style", file), "utf8");
    expect(style("SKILL.md")).toContain("Review implementation, not visual taste");
    expect(style("patterns/best-practices.md")).toContain("recognition, emotion and storytelling");
    expect(style("foundations/review-checklist.md")).toContain("A visual technique alone is not evidence");
  });

  test("is cataloged, bundled and wrapped without installation side effects", () => {
    const entry = getSkillCatalog(root).find((item) => item.name === "mahiro-unslop");
    expect(entry?.hasMarkdownCommand).toBe(true);
    expect(entry?.inDefaultBundle).toBe(true);
    expect(getInventoryGaps(root)).toEqual([]);
    const manifest = JSON.parse(readFileSync(join(root, ".claude-plugin/marketplace.json"), "utf8"));
    expect(manifest.bundles[0].commands).toContain("mahiro-unslop");
    for (const file of ["README.md", "skills/llms.txt"]) {
      expect(readFileSync(join(root, file), "utf8")).toContain("`mahiro-unslop`");
    }
    const command = readFileSync(join(root, "commands/mahiro-unslop.md"), "utf8");
    expect(command).toContain('skill: "mahiro-unslop"');
    expect(command).toContain("hand off to art-direction");
    expect(command).toContain("current agent's configured skills root");
  });

  test("ships discreet provenance, notices and no private experiment paths", () => {
    const provenance = read("references/provenance.md");
    for (const source of ["cursor/plugins", "theclaymethod/unslop", "jakubkrehel/skills"]) {
      expect(provenance).toContain(source);
    }
    expect(read("THIRD-PARTY-NOTICES")).toContain("Copyright (c) 2026 Lauren Tan");
    expect(read("THIRD-PARTY-NOTICES")).toContain("Copyright (c) 2026 Jakub Krehel");
    const textFiles = listFiles(skillRoot).filter((file) => /\.(?:md|mjs|yaml)$/.test(file));
    for (const file of textFiles) {
      expect(read(file)).not.toMatch(/\/tmp\/|\/Users\/|taste-research|experiment logs/);
    }
  });
});
