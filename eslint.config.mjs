import { defineConfig } from "eslint/config";
import eslint from "@eslint/js";
import json from "@eslint/json";
import tseslint from "typescript-eslint";

export default defineConfig(
  {
    ignores: ["out/**", "node_modules/**"],
  },
  {
    files: ["**/*.{js,mjs,cjs,ts,mts,cts,tsx}"],
    extends: [eslint.configs.recommended, tseslint.configs.recommended],
  },
  {
    files: ["package.json"],
    plugins: {
      json,
      local: {
        rules: {
          "vscode-version-alignment": {
            create(context) {
              function member(object, name) {
                return object?.type === "Object"
                  ? object.members.find((entry) => entry.name.value === name)
                  : undefined;
              }

              return {
                Document(node) {
                  const engine = member(member(node.body, "engines")?.value, "vscode");
                  const types = member(member(node.body, "devDependencies")?.value, "@types/vscode");
                  if (
                    engine?.value.type !== "String" ||
                    types?.value.type !== "String" ||
                    !engine.value.value ||
                    engine.value.value !== types.value.value
                  ) {
                    context.report({
                      node: types?.value ?? engine?.value ?? node.body,
                      message: 'engines.vscode and devDependencies["@types/vscode"] must be non-empty matching strings.',
                    });
                  }
                },
              };
            },
          },
          "node-version-alignment": {
            create(context) {
              function member(object, name) {
                return object?.type === "Object"
                  ? object.members.find((entry) => entry.name.value === name)
                  : undefined;
              }

              return {
                Document(node) {
                  const engine = member(member(node.body, "engines")?.value, "node");
                  const types = member(member(node.body, "devDependencies")?.value, "@types/node");
                  const major = (value) =>
                    value?.type === "String"
                      ? value.value.match(/^(?:\^|~)?(\d+)(?:\.(?:\d+|x|\*)(?:\.(?:\d+|x|\*))?)?$/)?.[1]
                      : undefined;
                  const engineMajor = major(engine?.value);
                  const typesMajor = major(types?.value);

                  if (!engineMajor || engineMajor !== typesMajor) {
                    context.report({
                      node: types?.value ?? engine?.value ?? node.body,
                      message: 'engines.node and devDependencies["@types/node"] must declare the same single major version.',
                    });
                  }
                },
              };
            },
          },
        },
      },
    },
    language: "json/json",
    rules: {
      "local/vscode-version-alignment": "error",
      "local/node-version-alignment": "error",
    },
  },
  {
    files: ["*.mjs"],
    languageOptions: {
      globals: {
        console: "readonly",
        process: "readonly",
      },
    },
  },
  {
    files: ["src/**/*.ts"],
    rules: {
      "no-throw-literal": "error",
      "no-unused-expressions": "error",
      curly: "error",
      "@typescript-eslint/naming-convention": [
        "error",
        {
          selector: "class",
          format: ["PascalCase"],
        },
      ],
      semi: ["error", "always"],
      eqeqeq: "error",
    },
  }
);
