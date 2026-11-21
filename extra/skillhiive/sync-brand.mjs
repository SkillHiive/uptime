#!/usr/bin/env node
// SkillHiive: copies the brand tokens and the Poppins files from a local checkout of
// SkillHiive/skillhiive (the platform repo) into src/assets/skillhiive/.
// Run by hand when platform changes its tokens. The build never reads outside this repo.
//
//   node extra/skillhiive/sync-brand.mjs [path to platform checkout]
//
// Default platform path: ../platform (the SkillHiive workspace layout).

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const platform = path.resolve(process.argv[2] ?? path.join(root, "../platform"));
const out = path.join(root, "src/assets/skillhiive");

const files = {
    tokens: "packages/brand/src/web/tokens.css",
    fonts: "apps/web/src/assets/fonts/poppins",
};
const fontFiles = ["Poppins-Regular.ttf", "Poppins-Bold.ttf", "OFL.txt"];

if (!fs.existsSync(path.join(platform, files.tokens))) {
    console.error(`No platform checkout at ${platform}`);
    process.exit(1);
}

let commit = "unknown";
try {
    commit = execFileSync("git", ["-C", platform, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
    const dirty = execFileSync("git", ["-C", platform, "status", "--porcelain", "--", files.tokens, files.fonts], {
        encoding: "utf8",
    }).trim();
    if (dirty) {
        commit += " (with uncommitted changes)";
    }
} catch {
    // Not a git checkout; keep "unknown".
}

fs.mkdirSync(path.join(out, "fonts"), { recursive: true });

const tokens = fs.readFileSync(path.join(platform, files.tokens), "utf8");
const header =
    "/*\n" +
    " * Vendored from SkillHiive/skillhiive, packages/brand/src/web/tokens.css\n" +
    ` * at commit ${commit}. Do not edit: run extra/skillhiive/sync-brand.mjs.\n` +
    " * Local changes go in overrides.css.\n" +
    " */\n";
fs.writeFileSync(path.join(out, "tokens.css"), header + tokens);

for (const file of fontFiles) {
    fs.copyFileSync(path.join(platform, files.fonts, file), path.join(out, "fonts", file));
}

console.log(`Synced tokens and Poppins from ${platform} at ${commit}`);
