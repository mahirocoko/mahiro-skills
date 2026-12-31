import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { install } from "../src/install";
import { getInventoryGaps, getSkillCatalog, parseSkillFrontmatter } from "../src/repo";
import { makeTempEnv } from "./helpers";

const root = join(import.meta.dir, "..");
const skillRoot = join(root, "skills", "art-direction");
const read = (file: string) => readFileSync(join(skillRoot, file), "utf8");
const listFiles = (directory: string): string[] =>
  readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? listFiles(path) : [relative(skillRoot, path)];
  });

describe("art-direction product-screen polish", () => {
  test("routes product-screen polish while keeping valid references and clean boundaries", () => {
    const skill = read("SKILL.md");
    const metadata = parseSkillFrontmatter(skill);
    expect(metadata.name).toBe("art-direction");
    expect(metadata.description!.length).toBeLessThanOrEqual(1024);
    for (const term of ["product-screen polish", "dashboard", "admin panel", "UX/copy-only cleanup"]) {
      expect(metadata.description).toContain(term);
    }

    const links = [...skill.matchAll(/\]\((references\/[^)]+\.md)\)/g)].map((match) => match[1]);
    expect(links.sort()).toEqual([
      "references/comparison.md",
      "references/product-screen-polish.md",
      "references/provenance.md",
      "references/replication-workflow.md",
    ]);
    for (const link of links) expect(existsSync(join(skillRoot, link))).toBe(true);
    expect(listFiles(skillRoot).sort()).toEqual(["SKILL.md", "THIRD-PARTY-NOTICES", ...links]);

    expect(skill).toContain("Product-screen polish (data-heavy UIs)");
    expect(skill).toContain("Keep UX task-recovery and copy-only cleanup in `mahiro-unslop`.");
    expect(skill).toContain("Do not impose an external visual skin or invent data.");
  });

  test("keeps the polish workflow design-system-agnostic, theme-neutral, and script-safe", () => {
    const polish = read("references/product-screen-polish.md");
    for (const required of [
      "Audit-only requests stay read-only",
      "no-change remains a complete result",
      "Lock a content and behavior inventory first",
      "Never invent KPIs, deltas, trends, people, charts, or features",
      "never silently rewrite business data",
      "Space and structure",
      "Surface, color, and action hierarchy",
      "one primary CTA per view",
      "Icons and visual cues",
      "Typography, numerals, and script safety",
      "tabular-nums",
      "Thai and non-Latin script hygiene",
      "Data display, tables, forms, and micro-charts",
      "show no chart when no series exists",
      "Tables:",
      "Forms and filters:",
      "Empty and loading states:",
      "without dropping navigation or account access",
      "Human visual acceptance remains open",
    ]) {
      expect(polish).toContain(required);
    }

    for (const skinLeak of ["Fintrack", "unslop.css", "charts.js", "#194afb", "Geist", "Hugeicons", "yasirnoori"]) {
      expect(polish).not.toContain(skinLeak);
    }
    expect(read("SKILL.md")).not.toMatch(/Fintrack|unslop\.css|charts\.js|#194afb|Hugeicons/);
  });

  test("records MIT provenance and notices with no private paths", () => {
    const provenance = read("references/provenance.md");
    expect(provenance).toContain("yasirnoori/unslop-dashboard");
    expect(provenance).toContain("dfdefd48ee9116746b7d3be188c71133bb2d510d");
    expect(provenance).toContain("MIT");
    expect(provenance).toContain("Copyright (c) 2026 Yasir Ahmad Noori");
    expect(provenance).toContain("../THIRD-PARTY-NOTICES");

    const notices = read("THIRD-PARTY-NOTICES");
    expect(notices).toContain("MIT License");
    expect(notices).toContain("Copyright (c) 2026 Yasir Ahmad Noori");

    for (const file of listFiles(skillRoot)) {
      expect(read(file)).not.toMatch(/\/Users\/|\/tmp\//);
    }
  });

  test("exposes product-screen polish across command wrapper, README, and skill index", () => {
    const entry = getSkillCatalog(root).find((item) => item.name === "art-direction");
    expect(entry?.hasMarkdownCommand).toBe(true);
    expect(entry?.inDefaultBundle).toBe(true);
    expect(getInventoryGaps(root)).toEqual([]);

    const command = readFileSync(join(root, "commands/art-direction.md"), "utf8");
    const readme = readFileSync(join(root, "README.md"), "utf8");
    const index = readFileSync(join(root, "skills/llms.txt"), "utf8");
    for (const content of [command, readme, index]) {
      expect(content).toContain("product screens");
    }
    expect(command).toContain("current agent's configured skills root");
  });

  test("packages product-screen polish, provenance, and notices for Pi and Agy", () => {
    const temp = makeTempEnv();
    try {
      install("pi", "local", ["art-direction"], false, temp.env);
      const piRoot = join(temp.env.MAHIRO_SKILLS_CWD!, ".pi", "skills", "art-direction");
      expect(existsSync(join(piRoot, "references", "product-screen-polish.md"))).toBe(true);
      expect(existsSync(join(piRoot, "references", "provenance.md"))).toBe(true);
      expect(existsSync(join(piRoot, "THIRD-PARTY-NOTICES"))).toBe(true);

      install("agy", "local", ["art-direction"], false, temp.env);
      const agyRoot = join(temp.env.MAHIRO_SKILLS_CWD!, ".agents", "skills", "mh-art-direction");
      expect(existsSync(join(agyRoot, "references", "product-screen-polish.md"))).toBe(true);
      expect(existsSync(join(agyRoot, "references", "provenance.md"))).toBe(true);
      expect(existsSync(join(agyRoot, "THIRD-PARTY-NOTICES"))).toBe(true);
    } finally {
      temp.cleanup();
    }
  });
});
