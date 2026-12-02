import * as vscode from "vscode";
import { GitExtension, Repository } from "./git";

const WHAT_THE_COMMIT_URL = "https://whatthecommit.com/index.json";
const FETCH_TIMEOUT_MS = 10_000;

export function activate(context: vscode.ExtensionContext): void {
  let inFlightController: AbortController | undefined;

  context.subscriptions.push(
    { dispose: () => inFlightController?.abort() },
    vscode.commands.registerCommand(
      "wtc.getCommitMessage",
      async (sourceControl?: Pick<vscode.SourceControl, "rootUri">) => {
        const repo = await getRepository(sourceControl);
        if (!repo) {
          vscode.window.showErrorMessage("No Git repository found.");
          return;
        }

        inFlightController?.abort();
        const controller = new AbortController();
        inFlightController = controller;

        const addPermalink = vscode.workspace
          .getConfiguration("wtc")
          .get<boolean>("addPermalink", false);

        try {
          const commit = await fetchWhatTheCommitMessage(controller.signal);
          if (controller.signal.aborted) {
            return;
          }
          const permalinkSuffix = addPermalink
            ? `\n\npermalink: ${commit.permalink}`
            : "";
          repo.inputBox.value = `${commit.commit_message}${permalinkSuffix}`;
        } catch (err: unknown) {
          if (controller.signal.aborted) {
            return;
          }
          const message = err instanceof Error ? err.message : String(err);
          vscode.window.showErrorMessage(
            `Failed to fetch commit message: ${message}`
          );
        } finally {
          if (inFlightController === controller) {
            inFlightController = undefined;
          }
        }
      }
    )
  );
}

async function getRepository(
  sourceControl?: Pick<vscode.SourceControl, "rootUri">
): Promise<Repository | undefined> {
  const gitExtension =
    vscode.extensions.getExtension<GitExtension>("vscode.git");
  if (!gitExtension) {
    return undefined;
  }

  const exports = gitExtension.isActive
    ? gitExtension.exports
    : await gitExtension.activate();

  if (!exports.enabled) {
    return undefined;
  }

  const api = exports.getAPI(1);

  if (sourceControl?.rootUri) {
    return (
      api.getRepository(sourceControl.rootUri) ??
      api.repositories.find(
        (repo) =>
          repo.rootUri.toString() === sourceControl.rootUri?.toString()
      )
    );
  }

  const activeUri = vscode.window.activeTextEditor?.document.uri;
  if (activeUri) {
    const activeRepo = api.getRepository(activeUri);
    if (activeRepo) {
      return activeRepo;
    }
  }

  return api.repositories[0];
}

interface WhatTheCommitResponse {
  commit_message: string;
  permalink: string;
}

function isWhatTheCommitResponse(
  value: unknown
): value is WhatTheCommitResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return (
    typeof record.commit_message === "string" &&
    typeof record.permalink === "string"
  );
}

async function fetchWhatTheCommitMessage(
  signal: AbortSignal
): Promise<WhatTheCommitResponse> {
  const response = await fetch(WHAT_THE_COMMIT_URL, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(FETCH_TIMEOUT_MS)]),
  });
  if (!response.ok) {
    throw new Error(
      `HTTP request failed with status ${response.status}: ${response.statusText}`
    );
  }

  const data: unknown = await response.json();
  if (!isWhatTheCommitResponse(data)) {
    throw new Error("Unexpected response format from WhatTheCommit.");
  }

  return data;
}
