#!/usr/bin/env bun
import { join } from "path";
import {
  getPaths,
  linkTrackedRepo,
  resolveTrackingRepo,
  updateOriginsFile,
  updateSlugsFile,
} from "./utils.ts";

const input = process.argv[2];

if (!input) {
  console.log(`Usage: bun "${import.meta.path}" <owner/repo|url|repo>`);
  process.exit(1);
}

const repoInfo = resolveTrackingRepo(input);

const paths = getPaths();
const repoDir = join(paths.learnDir, repoInfo.owner, repoInfo.name);
const originPath = join(repoDir, "origin");

console.log(`Learning: ${repoInfo.slug}`);

const localPath = linkTrackedRepo(repoInfo.slug, originPath);

updateSlugsFile(paths.slugsFile, repoInfo.slug, localPath);
updateOriginsFile(paths.learnOriginsFile, repoInfo.slug);

console.log(`Ready: ${originPath} → ${localPath}`);
