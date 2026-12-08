import js from "@eslint/js";

const NODE_GLOBALS = {
  AbortController: "readonly",
  AbortSignal: "readonly",
  Buffer: "readonly",
  Response: "readonly",
  Request: "readonly",
  URL: "readonly",
  clearTimeout: "readonly",
  crypto: "readonly",
  fetch: "readonly",
  Headers: "readonly",
  performance: "readonly",
  process: "readonly",
  setTimeout: "readonly",
  TextEncoder: "readonly",
  TextDecoder: "readonly",
};

const BROWSER_GLOBALS = {
  AbortController: "readonly",
  AudioContext: "readonly",
  Blob: "readonly",
  clearTimeout: "readonly",
  createImageBitmap: "readonly",
  document: "readonly",
  fetch: "readonly",
  FileReader: "readonly",
  HTMLCanvasElement: "readonly",
  HTMLDialogElement: "readonly",
  HTMLInputElement: "readonly",
  HTMLSelectElement: "readonly",
  HTMLTextAreaElement: "readonly",
  Image: "readonly",
  localStorage: "readonly",
  navigator: "readonly",
  OffscreenCanvas: "readonly",
  performance: "readonly",
  sessionStorage: "readonly",
  setTimeout: "readonly",
  SpeechSynthesisUtterance: "readonly",
  URL: "readonly",
  window: "readonly",
};

const WORKER_GLOBALS = {
  caches: "readonly",
  fetch: "readonly",
  Response: "readonly",
  self: "readonly",
  URL: "readonly",
};

export default [
  {
    ignores: ["dist/**", "coverage/**", "node_modules/**"],
  },
  js.configs.recommended,
  {
    files: ["src/**/*.js", "adapters/**/*.mjs", "scripts/**/*.mjs"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: NODE_GLOBALS,
    },
    rules: {
      "no-console": "error",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-var": "error",
      "prefer-const": "error",
      eqeqeq: ["error", "always"],
      curly: ["error", "all"],
      "max-depth": ["error", 3],
      "max-lines-per-function": ["error", { max: 50, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: ["web/js/**/*.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: BROWSER_GLOBALS,
    },
    rules: {
      "no-console": "error",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-var": "error",
      "prefer-const": "error",
      eqeqeq: ["error", "always"],
      curly: ["error", "all"],
      "max-depth": ["error", 3],
      "max-lines-per-function": ["error", { max: 50, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    files: ["web/sw.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: WORKER_GLOBALS,
    },
    rules: {
      "no-console": "error",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-var": "error",
      "prefer-const": "error",
      eqeqeq: ["error", "always"],
      curly: ["error", "all"],
      "max-depth": ["error", 3],
    },
  },
  {
    files: ["test/**/*.js"],
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: "module",
      globals: NODE_GLOBALS,
    },
    rules: {
      "no-console": "error",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-var": "error",
      "prefer-const": "error",
      eqeqeq: ["error", "always"],
      curly: ["error", "all"],
      "max-depth": ["error", 3],
    },
  },
];
