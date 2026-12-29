import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = import.meta.dirname;
const SRC_DIR = path.join(ROOT, "src");
const THEMES_DIR = path.join(SRC_DIR, "themes");
const PLUGINS_DIR = path.join(SRC_DIR, "plugins");
const DIST_DIR = path.join(ROOT, "dist");

function compareLex(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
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

/**
 * Resolve ordered core module descriptors under `src/` (01..08, supporting both
 * `NN-name.js` files and `NN-name/*.js` directories), plus `00-meta.js` and `09-main.js`.
 */
export function resolveOrderedCoreEntries(srcDir = SRC_DIR) {
  const dirents = fs
    .readdirSync(srcDir, { withFileTypes: true })
    .filter((ent) => /^\d{2}-/.test(ent.name))
    .sort((a, b) => compareLex(a.name, b.name));

  let metaFile = null;
  let mainFile = null;
  const coreFiles = [];

  for (const ent of dirents) {
    if (ent.name === "00-meta.js" && ent.isFile()) {
      metaFile = { label: ent.name, fullPath: path.join(srcDir, ent.name) };
      continue;
    }
    if (ent.name === "09-main.js" && ent.isFile()) {
      mainFile = { label: ent.name, fullPath: path.join(srcDir, ent.name) };
      continue;
    }
    if (ent.isFile() && /\.js$/i.test(ent.name)) {
      coreFiles.push({ label: ent.name, fullPath: path.join(srcDir, ent.name) });
    } else if (ent.isDirectory()) {
      const subDir = path.join(srcDir, ent.name);
      const subEntries = fs
        .readdirSync(subDir, { withFileTypes: true })
        .filter((sub) => sub.isFile() && /\.js$/i.test(sub.name))
        .sort((a, b) => compareLex(a.name, b.name));
      for (const sub of subEntries) {
        coreFiles.push({
          label: `${ent.name}/${sub.name}`,
          fullPath: path.join(subDir, sub.name),
        });
      }
    }
  }

  return { coreFiles, metaFile, mainFile };
}

/**
 * Return absolute paths of all core JS source files (including files inside
 * `src/\d{2}-*\/` directories, excluding `00-meta.js`).
 */
export function collectCoreSourceFiles(srcDir = SRC_DIR) {
  const { coreFiles, mainFile } = resolveOrderedCoreEntries(srcDir);
  const files = coreFiles.map((entry) => entry.fullPath);
  if (mainFile) files.push(mainFile.fullPath);
  return files;
}

/**
 * Read a single core module by base name or filename (e.g. `"02-utils-api"`,
 * `"02-utils-api.js"`, `"05-shell-composer"`, `"07-post-chat.js"`).
 * Supports both single `.js` files and directory-based modules.
 */
export function readCoreModule(name, srcDir = SRC_DIR) {
  const raw = String(name || "").trim();
  const base = raw.replace(/\.js$/i, "");
  if (!base || base.includes("/") || base.includes("\\") || base.includes("..")) {
    throw new Error(`Invalid core module name: ${name}`);
  }
  const filePath = path.join(srcDir, `${base}.js`);
  const dirPath = path.join(srcDir, base);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    return fs.readFileSync(filePath, "utf8");
  }
  if (fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory()) {
    const subFiles = fs
      .readdirSync(dirPath, { withFileTypes: true })
      .filter((ent) => ent.isFile() && /\.js$/i.test(ent.name))
      .sort((a, b) => compareLex(a.name, b.name));
    if (subFiles.length === 0) {
      throw new Error(`Core module directory is empty: ${dirPath}`);
    }
    return `${subFiles
      .map((ent) => fs.readFileSync(path.join(dirPath, ent.name), "utf8").trimEnd())
      .join("\n")}\n`;
  }
  throw new Error(`Core module not found: ${name} (checked ${filePath} and ${dirPath})`);
}

const isCore = process.argv.includes("--core");
const CORE_EXCLUDED_PLUGINS = new Set(["core-hub-analytics.js", "core-right-services.js"]);
const CORE_EXCLUDED_CONNECT_HOSTS = new Set([
  "seek.li",
  "stockping.meowvps.com",
  "agent-api.nodeseek.org",
  "agent.nodeseek.org",
]);

export function buildUserScript({
  local = process.argv.includes("--local") || process.env.SEEKCHAT_LOCAL === "1",
  checkOnly = process.argv.includes("--check"),
  core = isCore,
  profile,
  dryRun = false,
  tempSync = process.env.SEEKCHAT_TEMP_SYNC || "",
} = {}) {
  const resolvedProfile = profile === "core" || (profile !== "full" && Boolean(core)) ? "core" : "full";
  const isCoreBuild = resolvedProfile === "core";
  if (!dryRun && !checkOnly) fs.mkdirSync(DIST_DIR, { recursive: true });

  const { coreFiles, metaFile, mainFile } = resolveOrderedCoreEntries(SRC_DIR);
  const metaPath = metaFile ? metaFile.fullPath : path.join(SRC_DIR, "00-meta.js");
  const cfgPath = path.join(SRC_DIR, "01-config-icons.js");

  // 构建前版本三端一致性校验（00-meta.js / package.json / 01-config-icons.js）
  const pkgVer = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
  const metaRawForVer = fs.readFileSync(metaPath, "utf8");
  const metaVerMatch = metaRawForVer.match(/^\/\/\s*@version\s+(\S+)/m);
  const cfgRawForVer = fs.readFileSync(cfgPath, "utf8");
  if (!metaVerMatch || metaVerMatch[1] !== pkgVer) {
    throw new Error(`Version mismatch: package.json=${pkgVer}, 00-meta.js=${metaVerMatch ? metaVerMatch[1] : "missing"}`);
  }
  const fallback = cfgRawForVer.match(/\bcurrent:\s*\(typeof GM_info[^\r\n]*\)\s*\|\|\s*"([^"]+)"/);
  if (fallback?.[1] !== pkgVer) {
    throw new Error(`Version mismatch: 01-config-icons.js fallback=${fallback?.[1] ?? "missing"}, expected ${pkgVer}`);
  }

  let meta = metaRawForVer.trimEnd();
  if (isCoreBuild) {
    meta = meta
      .split(/\r?\n/)
      .filter((line) => {
        const m = line.match(/^\/\/\s*@connect\s+(\S+)/i);
        return !(m && CORE_EXCLUDED_CONNECT_HOSTS.has(m[1].toLowerCase()));
      })
      .map((line) => {
        if (/^\/\/\s*@name\b/i.test(line)) {
          return line.replace(/^(\/\/\s*@name\s+)(.+)$/, "$1$2 Core");
        }
        if (!local && /^\/\/\s*@updateURL\b/i.test(line)) {
          return line.replace(/nodeseek-chat-ui\.meta\.js\b/, "nodeseek-chat-ui.core.meta.js");
        }
        if (!local && /^\/\/\s*@downloadURL\b/i.test(line)) {
          return line.replace(/nodeseek-chat-ui\.user\.js\b/, "nodeseek-chat-ui.core.user.js");
        }
        return line;
      })
      .join("\n");
  }
  if (local) {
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

  const themeFiles = readDirJsOrdered(THEMES_DIR, "themes");
  const allPluginFiles = readDirJsOrdered(PLUGINS_DIR, "plugins");
  const pluginFiles = isCoreBuild
    ? allPluginFiles.filter((f) => !CORE_EXCLUDED_PLUGINS.has(path.basename(f.fullPath)))
    : allPluginFiles;
  const mainFiles = mainFile ? [mainFile] : [];

  const manifestStub = {
    label: "build-manifest",
    code: `  const NSC_BUILD_PROFILE = "${resolvedProfile}";\n  const NSC_DISCOVERED_MODULES = ${JSON.stringify({
      mode: local ? "local" : "release",
      profile: resolvedProfile,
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

  for (const { label, fullPath } of mainFiles) {
    const body = fs.readFileSync(fullPath, "utf8").trimEnd();
    parts.push(`  // ==========================================================================\n  // Module: ${label}\n  // ==========================================================================\n${body}`);
  }

  const output = `${meta}\n\n(function () {\n  "use strict";\n\n${parts.join("\n\n")}\n})();\n`;

  const outFileBase = isCoreBuild ? "nodeseek-chat-ui.core" : "nodeseek-chat-ui";
  const outUserJs = path.join(DIST_DIR, `${outFileBase}${local ? ".local" : ""}.user.js`);
  const outMetaJs = local ? null : path.join(DIST_DIR, `${outFileBase}.meta.js`);
  const artifacts = [[outUserJs, output]];
  if (outMetaJs) artifacts.push([outMetaJs, `${meta}\n`]);
  if (!dryRun) {
    for (const [file, content] of artifacts) {
      if (!checkOnly) fs.writeFileSync(file, content, "utf8");
      else if (fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n") !== content.replace(/\r\n/g, "\n")) {
        throw new Error(`${path.relative(ROOT, file)} differs from the current build; run node build.mjs${isCoreBuild ? " --core" : ""}`);
      }
    }

    if (!checkOnly && tempSync && fs.existsSync(path.dirname(tempSync))) {
      fs.writeFileSync(tempSync, output, "utf8");
    }

    execFileSync(process.execPath, ["--check", outUserJs], { stdio: "inherit" });
    console.log(
      `${checkOnly ? "Verified" : "Built"} ${outUserJs} (${output.split("\n").length} lines, mode=${local ? "local" : "release"}, profile=${resolvedProfile}) from ${coreFiles.length} core + ${themeFiles.length} themes + ${pluginFiles.length} plugins + ${mainFiles.length} main.`
    );
  }
  return { outUserJs, outMetaJs, output, meta, profile: resolvedProfile, coreFiles, themeFiles, pluginFiles, mainFiles };
}

const isCliEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCliEntry) {
  buildUserScript();
}
