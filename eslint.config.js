import path from "node:path";
import comments from "@eslint-community/eslint-plugin-eslint-comments";
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import drizzle from "eslint-plugin-drizzle";
import svelte from "eslint-plugin-svelte";
import { defineConfig, includeIgnoreFile } from "eslint/config";
import globals from "globals";
import ts from "typescript-eslint";

const gitignorePath = path.resolve(import.meta.dirname, ".gitignore");

// The names this repo gives the database and a transaction. The Drizzle rules check calls on these only.
const databaseNames = ["db", "transaction"];

export default defineConfig(
  includeIgnoreFile(gitignorePath),
  js.configs.recommended,
  ts.configs.recommended,
  svelte.configs.recommended,
  prettier,
  svelte.configs.prettier,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      "no-undef": "off",
    },
  },
  {
    files: ["**/*.ts", "**/*.svelte", "**/*.svelte.ts", "**/*.svelte.js"],
    languageOptions: {
      parserOptions: {
        projectService: true,
        extraFileExtensions: [".svelte"],
        parser: ts.parser,
      },
    },
    rules: {
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-misused-promises": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
    },
  },
  {
    rules: {
      "svelte/button-has-type": "error",
      "svelte/prefer-const": "error",
      eqeqeq: "error",
      "no-console": ["error", { allow: ["warn", "error"] }],
      "@typescript-eslint/no-non-null-assertion": "error",
    },
  },
  {
    linterOptions: { reportUnusedDisableDirectives: "error" },
    plugins: { "eslint-comments": comments, drizzle },
    rules: {
      // An eslint-disable comment ends with its reason: `-- why this line is an exception`.
      "eslint-comments/require-description": "error",
      // A delete or update with no where changes every row in the table.
      "drizzle/enforce-delete-with-where": ["error", { drizzleObjectName: databaseNames }],
      "drizzle/enforce-update-with-where": ["error", { drizzleObjectName: databaseNames }],
      // Limits on size and branching. eslint-suppressions.json lists the code that was over a limit when the limit came in.
      complexity: ["error", 15],
      "max-depth": ["error", 3],
      "max-params": ["error", 4],
      "max-lines": ["error", 600],
    },
  },
  {
    // Routes and components get their data from a function in $lib/server. A type import is fine.
    // The health route is the exception: it pings the database itself.
    files: ["src/routes/**", "src/lib/components/**"],
    ignores: ["**/*.test.ts", "src/routes/api/health/**"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              // The database client, the schema and Drizzle itself, by the $lib alias or a relative path. Other files in $lib/server/db hold functions to call.
              regex: String.raw`^((\$lib|(\.\./)+lib)/server/db(/index|/schema)?|drizzle-orm(/.*)?)$`,
              allowTypeImports: true,
              message: "Routes and components do not query the database. Move the query into a function in $lib/server and call that.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["scripts/**/*.{ts,mjs}"],
    rules: {
      "no-console": "off",
    },
  },
  {
    // Playwright fixtures take an empty {} first parameter when they depend on no other fixture
    files: ["e2e/**/*.ts"],
    rules: {
      "no-empty-pattern": ["error", { allowObjectPatternsAsParameters: true }],
    },
  }
);
