import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const groups = [
  {
    brand: "GPT",
    families: ["luna", "terra", "sol", "astra"],
    providers: ["github-copilot", "openai", "openai-codex"],
    providerLabel: "GitHub Copilot or OpenAI",
  },
  {
    brand: "Claude",
    families: ["haiku", "sonnet", "opus", "fable"],
    providers: ["github-copilot", "anthropic"],
    providerLabel: "GitHub Copilot or Anthropic",
  },
];
const versionOrder = new Intl.Collator("en", { numeric: true });

export default function (pi: ExtensionAPI) {
  for (const { brand, families, providers, providerLabel } of groups) {
    for (const family of families) {
      const pattern = brand === "GPT"
        ? new RegExp(`^gpt-(\\d+(?:\\.\\d+)*)-${family}$`, "i")
        : new RegExp(`^claude-(?:${family}(?:-(\\d+(?:[.-]\\d+)*))?|(\\d+(?:[.-]\\d+)*)-${family})(?:-\\d{8})?$`, "i");
      register(family, brand, providers, providerLabel, pattern);
    }
  }

  function register(family: string, brand: string, providers: string[], providerLabel: string, pattern: RegExp) {
    pi.registerCommand(family, {
      description: `Switch to the latest available ${brand} ${family} model on your current ${providerLabel} provider`,
      handler: async (_args, ctx) => {
        const provider = ctx.model?.provider;
        if (!provider || !providers.includes(provider)) {
          ctx.ui.notify(`Use /model to select a ${providerLabel} model first.`, "warning");
          return;
        }

        const model = ctx.modelRegistry.getAvailable()
          .flatMap(model => {
            if (model.provider !== provider) return [];
            const match = pattern.exec(model.id);
            if (!match) return [];
            const version = (match[1] ?? match[2] ?? "").replaceAll("-", ".");
            return [{ model, version }];
          })
          .sort((a, b) => versionOrder.compare(b.version, a.version))[0]?.model;

        if (!model) {
          ctx.ui.notify(`No ${brand} ${family} model is available on ${provider}.`, "warning");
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
