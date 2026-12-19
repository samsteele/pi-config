import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { readSessionParent } from "./shared/session-parent.ts";
import { homedir } from "node:os";
import { relative } from "node:path";
import { indexedColor, parseColor, truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

function formatCount(value: number): string {
  if (value >= 1_000_000) {
    const decimals = value >= 10_000_000 ? 0 : 1;
    return `${(value / 1_000_000).toFixed(decimals).replace(/\.0$/, "")}M`;
  }
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(value);
}

export default function (pi: ExtensionAPI) {
  pi.on("session_start", async (_event, ctx) => {
    if (ctx.mode !== "tui") return;

    const sessionFile = ctx.sessionManager.getSessionFile();
    let isFork = false;
    if (sessionFile) {
      try {
        isFork = Boolean(await readSessionParent(sessionFile));
      } catch {
        // Treat an unreadable or ephemeral session as a root session for the status display.
      }
    }

    ctx.ui.setFooter((tui, theme, footerData) => {
      const unsubscribeBranchChange = footerData.onBranchChange(() => tui.requestRender());
      return {
        dispose: unsubscribeBranchChange,
        render(width: number): string[] {
          const context = ctx.getContextUsage();
          const contextText = context
            ? `${context.tokens === null ? "?" : formatCount(context.tokens)} / ${formatCount(context.contextWindow)}`
            : "? / ?";
          const contextThreshold = ctx.model?.cost.tiers?.reduce(
            (lowest, tier) => Math.min(lowest, tier.inputTokensAbove),
            Number.POSITIVE_INFINITY,
          );
          const contextWarning = contextThreshold !== undefined && Number.isFinite(contextThreshold) &&
            context?.tokens !== null && context?.tokens !== undefined && context.tokens > contextThreshold;

          let estimatedCost = 0;
          for (const entry of ctx.sessionManager.getEntries()) {
            if (entry.type === "message" && entry.message.role === "assistant") {
              estimatedCost += entry.message.usage.cost.total;
            } else if (
              (entry.type === "usage" || entry.type === "compaction" || entry.type === "branch_summary") &&
              entry.usage
            ) {
              estimatedCost += entry.usage.cost.total;
            }
          }

          const homeRelativePath = relative(homedir(), ctx.cwd);
          const cwd = homeRelativePath === ""
            ? "~"
            : homeRelativePath.startsWith("..")
              ? homeRelativePath
              : `~/${homeRelativePath}`;
          const cwdDisplay = theme.style(cwd, { fg: indexedColor(2) });
          const sessionType = isFork
            ? theme.style("FORK", { fg: indexedColor(3) })
            : theme.fg("dim", "ROOT");
          const branch = footerData.getGitBranch();
          const branchDisplay = branch ? theme.style(`(${branch})`, { fg: indexedColor(1) }) : "";
          const contextDisplay = contextWarning
            ? theme.style(`((${contextText}))`, { fg: indexedColor(3) })
            : theme.fg("dim", contextText);
          const costDisplay = theme.fg("dim", `~$${estimatedCost.toFixed(2)}`);
          const left = [cwdDisplay, branchDisplay, sessionType, `${contextDisplay} · ${costDisplay}`]
            .filter(Boolean)
            .join(theme.fg("dim", " · "));
          const modelName = ctx.model?.name ?? ctx.model?.id ?? "no-model";
          const modelIdentity = `${ctx.model?.id ?? ""} ${ctx.model?.name ?? ""}`;
          const family = /(?:^|[^a-z])(luna|terra|sol|astra)(?:$|[^a-z])/i.exec(modelIdentity)?.[1]?.toLowerCase();
          const modelColour = family === "luna" ? 2 : family === "terra" ? 3 : family === "sol" ? 1 : family === "astra" ? "#7F00FF" : undefined;
          const model = modelColour === undefined
            ? theme.fg("dim", modelName)
            : theme.style(modelName, { fg: parseColor(modelColour) });
          const padding = " ".repeat(Math.max(1, width - visibleWidth(left) - visibleWidth(model)));
          return [truncateToWidth(`${left}${padding}${model}`, width)];
        },
        invalidate() {},
      };
    });
  });
}
