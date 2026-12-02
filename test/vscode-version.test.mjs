import assert from "node:assert/strict";
import { test } from "node:test";
import { ESLint } from "eslint";

const eslint = new ESLint();

async function lintManifest(manifest) {
  const [result] = await eslint.lintText(JSON.stringify(manifest, null, 2), {
    filePath: "package.json",
  });
  return result.messages;
}

test("accepts matching VS Code version strings", async () => {
  const messages = await lintManifest({
    engines: { vscode: "^1.96.0" },
    devDependencies: { "@types/vscode": "^1.96.0" },
  });
  assert.deepEqual(messages, []);
});

test("reports mismatches on the types version", async () => {
  for (const [engine, types] of [["^1.96.0", "^1.97.0"], ["^1.97.0", "^1.96.0"]]) {
    const messages = await lintManifest({
      engines: { vscode: engine },
      devDependencies: { "@types/vscode": types },
    });
    assert.equal(messages.length, 1);
    assert.equal(messages[0].ruleId, "local/vscode-version-alignment");
    assert.equal(messages[0].line, 6);
  }
});

test("reports missing, empty, and non-string versions", async () => {
  for (const manifest of [
    { devDependencies: { "@types/vscode": "^1.96.0" } },
    { engines: { vscode: "^1.96.0" } },
    { engines: { vscode: "" }, devDependencies: { "@types/vscode": "" } },
    { engines: { vscode: 1 }, devDependencies: { "@types/vscode": 1 } },
  ]) {
    const messages = await lintManifest(manifest);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].ruleId, "local/vscode-version-alignment");
  }
});
