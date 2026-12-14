#!/usr/bin/env node
// Syncs package.json's version into the Claude Code and Kimi Code plugin manifests.
// Also copies promoted skills into kimi-skills for the Kimi plugin archive.
// Runs as part of `npm run version`, immediately after `changeset version`.
// With --check it changes nothing and exits 1 if any plugin version differs.

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const pluginPaths = [
  join(repo, ".claude-plugin", "plugin.json"),
  join(repo, "kimi.plugin.json"),
];

const { version } = JSON.parse(readFileSync(join(repo, "package.json"), "utf8"));
const check = process.argv.includes("--check");
let failed = false;

for (const pluginPath of pluginPaths) {
  const label = relative(repo, pluginPath);
  const source = readFileSync(pluginPath, "utf8");
  const plugin = JSON.parse(source);

  if (plugin.version === version) {
    console.log(`${label} version is ${version} (already in sync)`);
    continue;
  }

  if (check) {
    console.error(
      `${label} version is ${plugin.version}, package.json is ${version}. Run \`node scripts/sync-plugin-version.mjs\`.`,
    );
    failed = true;
    continue;
  }

  // Rewrite only the version line, to keep the key order and the formatting.
  const updated = source.replace(
    /("version"\s*:\s*")[^"]*(")/,
    `$1${version}$2`,
  );

  if (JSON.parse(updated).version !== version) {
    console.error(`Could not find a version field to replace in ${pluginPath}.`);
    process.exit(1);
  }

  writeFileSync(pluginPath, updated);
  console.log(`${label} version ${plugin.version} -> ${version}`);
}

if (failed) {
  process.exit(1);
}

if (!check) {
  const claudePlugin = JSON.parse(
    readFileSync(join(repo, ".claude-plugin", "plugin.json"), "utf8"),
  );
  const kimiSkillsPath = join(repo, "kimi-skills");
  rmSync(kimiSkillsPath, { recursive: true, force: true });
  mkdirSync(kimiSkillsPath);

  for (const skillPath of claudePlugin.skills) {
    cpSync(
      join(repo, skillPath),
      join(kimiSkillsPath, basename(skillPath)),
      { recursive: true },
    );
  }

  console.log(`Synced ${claudePlugin.skills.length} skills into kimi-skills`);
}
