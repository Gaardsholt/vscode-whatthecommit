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

function lintNodeManifest(manifest) {
  return lintManifest({
    engines: { vscode: "^1.96.0", ...manifest.engines },
    devDependencies: { "@types/vscode": "^1.96.0", ...manifest.devDependencies },
  });
}

test("accepts matching VS Code version strings", async () => {
  const messages = await lintManifest({
    engines: { vscode: "^1.96.0", node: "24.x" },
    devDependencies: { "@types/vscode": "^1.96.0", "@types/node": "^24.0.0" },
  });
  assert.deepEqual(messages, []);
});

test("reports mismatches on the types version", async () => {
  for (const [engine, types] of [["^1.96.0", "^1.97.0"], ["^1.97.0", "^1.96.0"]]) {
    const messages = await lintManifest({
      engines: { vscode: engine, node: "24.x" },
      devDependencies: { "@types/vscode": types, "@types/node": "^24.0.0" },
    });
    assert.equal(messages.length, 1);
    assert.equal(messages[0].ruleId, "local/vscode-version-alignment");
    assert.equal(messages[0].line, 7);
  }
});

test("reports missing, empty, and non-string versions", async () => {
  for (const manifest of [
    { engines: { node: "24.x" }, devDependencies: { "@types/vscode": "^1.96.0", "@types/node": "^24.0.0" } },
    { engines: { vscode: "^1.96.0", node: "24.x" }, devDependencies: { "@types/node": "^24.0.0" } },
    { engines: { vscode: "", node: "24.x" }, devDependencies: { "@types/vscode": "", "@types/node": "^24.0.0" } },
    { engines: { vscode: 1, node: "24.x" }, devDependencies: { "@types/vscode": 1, "@types/node": "^24.0.0" } },
  ]) {
    const messages = await lintManifest(manifest);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].ruleId, "local/vscode-version-alignment");
  }
});

test("accepts matching Node major versions", async () => {
  const messages = await lintNodeManifest({
    engines: { node: "24.x" },
    devDependencies: { "@types/node": "^24.9.0" },
  });
  assert.deepEqual(messages, []);
});

test("reports mismatched Node major versions", async () => {
  for (const [engine, types] of [["24.x", "^25.0.0"], ["25.x", "^24.0.0"]]) {
    const messages = await lintNodeManifest({
      engines: { node: engine },
      devDependencies: { "@types/node": types },
    });
    assert.equal(messages.length, 1);
    assert.equal(messages[0].ruleId, "local/node-version-alignment");
  }
});

test("reports missing and unalignable Node versions", async () => {
  for (const manifest of [
    { devDependencies: { "@types/node": "^24.0.0" } },
    { engines: { node: "24.x" } },
    { engines: { node: "" }, devDependencies: { "@types/node": "^24.0.0" } },
    { engines: { node: "24.x" }, devDependencies: { "@types/node": "" } },
    { engines: { node: 24 }, devDependencies: { "@types/node": "^24.0.0" } },
    { engines: { node: "24.x" }, devDependencies: { "@types/node": 24 } },
    { engines: { node: ">=24" }, devDependencies: { "@types/node": "^24.0.0" } },
    { engines: { node: "24.invalid" }, devDependencies: { "@types/node": "^24.0.0" } },
  ]) {
    const messages = await lintNodeManifest(manifest);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].ruleId, "local/node-version-alignment");
  }
});
