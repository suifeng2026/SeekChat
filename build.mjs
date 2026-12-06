import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = import.meta.dirname;
const SRC_DIR = path.join(ROOT, "src");
const THEMES_DIR = path.join(SRC_DIR, "themes");
const PLUGINS_DIR = path.join(SRC_DIR, "plugins");
const DIST_DIR = path.join(ROOT, "dist");
const TEMP_SYNC = process.env.SEEKCHAT_TEMP_SYNC || "";
const isLocalBuild = process.argv.includes("--local") || process.env.SEEKCHAT_LOCAL === "1";

const checkOnly = process.argv.includes("--check");
if (!checkOnly) fs.mkdirSync(DIST_DIR, { recursive: true });

// 构建前版本三端一致性校验（00-meta.js / package.json / 01-config-icons.js）
const pkgVer = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
const metaRawForVer = fs.readFileSync(path.join(SRC_DIR, "00-meta.js"), "utf8");
const metaVerMatch = metaRawForVer.match(/^\/\/\s*@version\s+(\S+)/m);
const cfgRawForVer = fs.readFileSync(path.join(SRC_DIR, "01-config-icons.js"), "utf8");
if (!metaVerMatch || metaVerMatch[1] !== pkgVer) {
  throw new Error(`Version mismatch: package.json=${pkgVer}, 00-meta.js=${metaVerMatch ? metaVerMatch[1] : "missing"}`);
}
const fallback = cfgRawForVer.match(/\bcurrent:\s*\(typeof GM_info[^\r\n]*\)\s*\|\|\s*"([^"]+)"/);
if (fallback?.[1] !== pkgVer) {
  throw new Error(`Version mismatch: 01-config-icons.js fallback=${fallback?.[1] ?? "missing"}, expected ${pkgVer}`);
}

function readDirJsOrdered(dirPath, prefix = "") {
  if (!fs.existsSync(dirPath)) return [];
  return fs
    .readdirSync(dirPath)
    .filter((f) => /\.js$/i.test(f))
    .sort((a, b) => {
      const aCustom = a.startsWith("custom-") ? 1 : 0;
      const bCustom = b.startsWith("custom-") ? 1 : 0;
      if (aCustom !== bCustom) return aCustom - bCustom;
      return a.localeCompare(b);
    })
    .map((f) => ({
      label: prefix ? `${prefix}/${f}` : f,
      fullPath: path.join(dirPath, f),
    }));
}

let meta = fs.readFileSync(path.join(SRC_DIR, "00-meta.js"), "utf8").trimEnd();
if (isLocalBuild) {
  meta = meta
    .split(/\r?\n/)
    .filter((line) => !/^\/\/\s*@(updateURL|downloadURL)\b/i.test(line))
    .map((line) => {
      if (/^\/\/\s*@name\b/i.test(line)) {
        return line.replace(/^(\/\/\s*@name\s+)(.+)$/, "$1$2 (Local)");
      }
      if (/^\/\/\s*@namespace\b/i.test(line)) {
        return line.replace(/^(\/\/\s*@namespace\s+)(.+)$/, (_, p, val) => {
          const clean = val.trim().replace(/#.*$/, "");
          return `${p}${clean}#seekchat-local`;
        });
      }
      return line;
    })
    .join("\n");
}

const coreFiles = fs
  .readdirSync(SRC_DIR)
  .filter((f) => /^\d{2}-.*\.js$/.test(f) && f !== "00-meta.js" && f !== "09-main.js")
  .sort()
  .map((f) => ({ label: f, fullPath: path.join(SRC_DIR, f) }));

const themeFiles = readDirJsOrdered(THEMES_DIR, "themes");
const pluginFiles = readDirJsOrdered(PLUGINS_DIR, "plugins");
const mainFile = fs.existsSync(path.join(SRC_DIR, "09-main.js"))
  ? [{ label: "09-main.js", fullPath: path.join(SRC_DIR, "09-main.js") }]
  : [];

const manifestStub = {
  label: "build-manifest",
  code: `  const NSC_DISCOVERED_MODULES = ${JSON.stringify({
    mode: isLocalBuild ? "local" : "release",
    themes: themeFiles.map((f) => f.label),
    plugins: pluginFiles.map((f) => f.label),
  })};`,
};

const allOrdered = [...coreFiles, ...themeFiles, ...pluginFiles];
const parts = allOrdered.map(({ label, fullPath }) => {
  const body = fs.readFileSync(fullPath, "utf8").trimEnd();
  return `  // ==========================================================================\n  // Module: ${label}\n  // ==========================================================================\n${body}`;
});

parts.push(`  // ==========================================================================\n  // Build Manifest\n  // ==========================================================================\n${manifestStub.code}`);

for (const { label, fullPath } of mainFile) {
  const body = fs.readFileSync(fullPath, "utf8").trimEnd();
  parts.push(`  // ==========================================================================\n  // Module: ${label}\n  // ==========================================================================\n${body}`);
}

const output = `${meta}\n\n(function () {\n  "use strict";\n\n${parts.join("\n\n")}\n})();\n`;

const outUserJs = path.join(DIST_DIR, isLocalBuild ? "nodeseek-chat-ui.local.user.js" : "nodeseek-chat-ui.user.js");
const artifacts = [[outUserJs, output]];
if (!isLocalBuild) artifacts.push([path.join(DIST_DIR, "nodeseek-chat-ui.meta.js"), `${meta}\n`]);
for (const [file, content] of artifacts) {
  if (!checkOnly) fs.writeFileSync(file, content, "utf8");
  else if (fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n") !== content.replace(/\r\n/g, "\n")) {
    throw new Error(`${path.relative(ROOT, file)} differs from the current build; run node build.mjs`);
  }
}

if (!checkOnly && TEMP_SYNC && fs.existsSync(path.dirname(TEMP_SYNC))) {
  fs.writeFileSync(TEMP_SYNC, output, "utf8");
}

execFileSync(process.execPath, ["--check", outUserJs], { stdio: "inherit" });
console.log(
  `${checkOnly ? "Verified" : "Built"} ${outUserJs} (${output.split("\n").length} lines, mode=${isLocalBuild ? "local" : "release"}) from ${coreFiles.length} core + ${themeFiles.length} themes + ${pluginFiles.length} plugins + ${mainFile.length} main.`
);
