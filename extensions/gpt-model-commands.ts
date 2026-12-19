import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const families = ["luna", "terra", "sol"] as const;
const versionedModel = /^gpt-\d+(?:\.\d+)*-(luna|terra|sol)$/i;
const versionOrder = new Intl.Collator("en", { numeric: true });

export default function (pi: ExtensionAPI) {
  for (const family of families) {
    pi.registerCommand(family, {
      description: `Switch to the latest available GPT ${family} model on GitHub Copilot`,
      handler: async (_args, ctx) => {
        const model = ctx.modelRegistry.getAvailable()
          .filter((model) => model.provider === "github-copilot" &&
            versionedModel.exec(model.id)?.[1]?.toLowerCase() === family)
          .sort((a, b) => versionOrder.compare(b.id, a.id))[0];

        if (!model) {
          ctx.ui.notify(`No GPT ${family} model is available on GitHub Copilot.`, "warning");
          return;
        }
        if (!(await pi.setModel(model))) {
          ctx.ui.notify(`Could not switch to ${model.id}. Check your GitHub Copilot login.`, "error");
          return;
        }
        ctx.ui.notify(`Switched to ${model.name ?? model.id}`, "info");
      },
    });
  }
}
