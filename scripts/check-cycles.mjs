/**
 * Static ES module circular-dependency detector across src/, adapters/, web/js/, and scripts/.
 * Exits non-zero if any circular import cycle exists.
 * @module scripts/check-cycles
 */

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCAN_DIRS = ["src", "adapters", "web/js", "scripts"];
const IMPORT_RE =
  /(?:import|export)[^;]*?from\s+["'](\.[^"']+)["']|import\(\s*["'](\.[^"']+)["']\s*\)/g;

/**
 * Recursively collect all .js and .mjs source files under a directory.
 * @param {string} dir
 * @returns {string[]}
 */
function collectJsFiles(dir) {
  /** @type {string[]} */
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectJsFiles(full));
    } else if (entry.isFile() && /\.(js|mjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

/**
 * Parse normalized relative ESM dependencies for one source file.
 * @param {string} filePath
 * @returns {string[]}
 */
function readDeps(filePath) {
  const text = readFileSync(filePath, "utf8");
  const deps = [];
  for (const match of text.matchAll(IMPORT_RE)) {
    const spec = match[1] ?? match[2];
    const target = path.resolve(path.dirname(filePath), spec);
    const webRel = spec.startsWith("../domain/") && filePath.includes(`${path.sep}web${path.sep}`);
    deps.push(webRel ? path.join(ROOT, "src", "domain", path.basename(spec)) : target);
  }
  return [...new Set(deps)];
}

/**
 * Traverse graph with 3-color DFS to detect any cycle.
 * @param {Map<string, string[]>} graph
 * @returns {string[][]}
 */
function findCycles(graph) {
  /** @type {Map<string, number>} */
  const color = new Map();
  /** @type {string[][]} */
  const cycles = [];

  /** @param {string} node @param {string[]} stack */
  const visit = (node, stack) => {
    color.set(node, 1);
    for (const dep of graph.get(node) ?? []) {
      const state = color.get(dep) ?? 0;
      if (state === 1) {
        cycles.push([...stack.slice(stack.indexOf(dep)), dep]);
      } else if (state === 0 && graph.has(dep)) {
        visit(dep, [...stack, dep]);
      }
    }
    color.set(node, 2);
  };

  for (const node of graph.keys()) {
    if ((color.get(node) ?? 0) === 0) {
      visit(node, [node]);
    }
  }
  return cycles;
}

function main() {
  const files = SCAN_DIRS.flatMap((d) => collectJsFiles(path.join(ROOT, d)));
  /** @type {Map<string, string[]>} */
  const graph = new Map(files.map((f) => [f, readDeps(f)]));
  const cycles = findCycles(graph);
  if (cycles.length > 0) {
    for (const cycle of cycles) {
      const rel = cycle.map((p) => path.relative(ROOT, p).replaceAll("\\", "/")).join(" -> ");
      process.stderr.write(`Circular import detected: ${rel}\n`);
    }
    process.exit(1);
  }
  process.stdout.write(`Circular import check passed (${files.length} modules, 0 cycles).\n`);
}

main();
