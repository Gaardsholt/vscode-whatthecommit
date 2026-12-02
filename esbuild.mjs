import esbuild from "esbuild";

const production = process.argv.includes("--production");
const watch = process.argv.includes("--watch");

/** @type {import("esbuild").Plugin} */
const esbuildProblemMatcherPlugin = {
  name: "esbuild-problem-matcher",
  setup(build) {
    build.onStart(() => {
      console.log("[watch] build started");
    });
    build.onEnd((result) => {
      for (const { text, location } of result.errors) {
        console.error(`✘ [ERROR] ${text}`);
        if (location) {
          console.error(
            `    ${location.file}:${location.line}:${location.column}:`
          );
        }
      }
      console.log("[watch] build finished");
    });
  },
};

/** @type {import("esbuild").BuildOptions} */
const sharedConfig = {
  entryPoints: ["src/extension.ts"],
  bundle: true,
  format: "cjs",
  minify: production,
  sourcemap: !production,
  sourcesContent: false,
  external: ["vscode"],
  logLevel: "silent",
  plugins: [esbuildProblemMatcherPlugin],
};

async function main() {
  const desktopCtx = await esbuild.context({
    ...sharedConfig,
    platform: "node",
    outfile: "out/desktop/extension.js",
  });

  const webCtx = await esbuild.context({
    ...sharedConfig,
    platform: "browser",
    outfile: "out/web/extension.js",
  });

  if (watch) {
    await Promise.all([desktopCtx.watch(), webCtx.watch()]);
  } else {
    await Promise.all([desktopCtx.rebuild(), webCtx.rebuild()]);
    await Promise.all([desktopCtx.dispose(), webCtx.dispose()]);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
