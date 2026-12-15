#!/usr/bin/env bun
import { appendFileSync, lstatSync, mkdirSync, unlinkSync } from "fs";
import { join } from "path";
import {
  matchesSlug,
  getPaths,
  getTrackedIncubateProjects,
  getTrackedLearnProjects,
  now,
  today,
} from "./utils.ts";

const [input, mode] = process.argv.slice(2);

if (!input || (mode && mode !== "learn" && mode !== "incubate")) {
  console.log(`Usage: bun "${import.meta.path}" <owner/repo|all> [learn|incubate]`);
  process.exit(1);
}

const paths = getPaths();
mkdirSync(paths.logDir, { recursive: true });
const logFile = join(paths.logDir, `offload-${today()}.log`);

function offloadProject(projectPath: string) {
  if (!lstatSync(projectPath).isSymbolicLink()) throw new Error(`Not a tracking link: ${projectPath}`);
  unlinkSync(projectPath);
}

function collectProjects() {
  return [
    ...getTrackedLearnProjects(paths.learnDir),
    ...getTrackedIncubateProjects(paths.incubateDir),
  ].filter((project) => !mode || project.mode === mode);
}

if (input === "all") {
  const projects = collectProjects();
  appendFileSync(logFile, `# Offload ${today()} ${now()}\n`);

  for (const project of projects) {
    const pathToRemove = project.mode === "learn" ? project.originPath : project.path;
    if (!pathToRemove) continue;

    console.log(`Offloading ${project.mode}: ${project.slug}`);
    appendFileSync(logFile, `\n## ${project.slug}\n- Type: ${project.mode}\n- Path: ${project.target ?? project.path}\n`);
    offloadProject(pathToRemove);
  }

  console.log(`Offloaded ${projects.length} projects → ${logFile}`);
  process.exit(0);
}

const matches = collectProjects().filter((project) => matchesSlug(project, input));
if (matches.length > 1) {
  console.error("Ambiguous project. Specify the exact owner/repo and tracking mode before unlinking.");
  process.exit(1);
}
const project = matches[0];
if (!project) {
  console.log(`Not found: ${input}`);
  process.exit(1);
}

const pathToRemove = project.mode === "learn" ? project.originPath : project.path;
if (!pathToRemove) {
  console.log(`No removable link for: ${project.slug}`);
  process.exit(1);
}

appendFileSync(logFile, `\n## ${project.slug}\n- Type: ${project.mode}\n- Path: ${project.target ?? project.path}\n`);
offloadProject(pathToRemove);
console.log(`Offloaded ${project.mode}: ${project.slug} → ${logFile}`);
