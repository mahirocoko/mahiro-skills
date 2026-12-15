#!/usr/bin/env bun
import { join } from "path";
import { getPaths, linkTrackedRepo, resolveTrackingRepo, updateSlugsFile } from "./utils.ts";

const args = process.argv.slice(2);
const input = args[0];

if (!input) {
  console.log(`Usage: bun "${import.meta.path}" <owner/repo|name> [--org org]`);
  process.exit(1);
}

const orgFlag = args.indexOf("--org");
const org = orgFlag === -1 ? undefined : args[orgFlag + 1];
if (orgFlag !== -1 && !org) throw new Error("--org requires an owner");
const repoInfo = resolveTrackingRepo(input, org);

const paths = getPaths();
const linkPath = join(paths.incubateDir, repoInfo.owner, repoInfo.name);

console.log(`Incubating: ${repoInfo.slug}`);

const localPath = linkTrackedRepo(repoInfo.slug, linkPath);

updateSlugsFile(paths.slugsFile, repoInfo.slug, localPath);

console.log(`Ready: ${linkPath} → ${localPath}`);
console.log(`GitHub: https://github.com/${repoInfo.slug}`);
