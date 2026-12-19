import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const families = ["luna", "terra", "sol", "astra"] as const;
const supportedProviders = new Set(["github-copilot", "openai", "openai-codex"]);
const versionedModel = new RegExp(`^gpt-\\d+(?:\\.\\d+)*-(${families.join("|")})$`, "i");
const versionOrder = new Intl.Collator("en", { numeric: true });

export default function (pi: ExtensionAPI) {
  for (const family of families) {
    pi.registerCommand(family, {
      description: `Switch to the latest available GPT ${family} model on your current Copilot or OpenAI provider`,
      handler: async (_args, ctx) => {
        const provider = ctx.model?.provider;
        if (!provider || !supportedProviders.has(provider)) {
          ctx.ui.notify("Use /model to select a GitHub Copilot or OpenAI model first.", "warning");
          return;
        }

        const model = ctx.modelRegistry.getAvailable()
          .filter((model) => model.provider === provider &&
            versionedModel.exec(model.id)?.[1]?.toLowerCase() === family)
          .sort((a, b) => versionOrder.compare(b.id, a.id))[0];

        if (!model) {
          ctx.ui.notify(`No GPT ${family} model is available on ${provider}.`, "warning");
          return;
        }
        if (!(await pi.setModel(model))) {
          ctx.ui.notify(`Could not switch to ${model.id}. Check your login with /login ${provider}.`, "error");
          return;
        }
        ctx.ui.notify(`Switched to ${model.name ?? model.id} (${provider})`, "info");
      },
    });
  }
}
