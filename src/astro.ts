import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

interface VitePluginLike {
  name: string;
  enforce: "post";
  transform: (
    code: string,
    id: string,
  ) => { code: string; map: null } | undefined;
}

/** The slice of Astro's integration API this uses, so `astro` isn't a dependency. */
interface AstroIntegrationLike {
  name: string;
  hooks: {
    "astro:config:setup": (params: {
      config: { root: URL };
      injectScript: (stage: "page" | "page-ssr", content: string) => void;
      updateConfig: (config: { vite: { plugins: VitePluginLike[] } }) => void;
    }) => void;
    "astro:routes:resolved": (params: {
      routes: { origin: string; type: string; entrypoint: string }[];
    }) => void;
  };
}

// Vite's file ids use forward slashes on every system.
const slashes = (path: string) => path.replaceAll("\\", "/");
// By path, since with pnpm another package's page can't import this one by name.
const styles = slashes(fileURLToPath(new URL("styles.css", import.meta.url)));

/**
 * ## Astro integration
 * Adds the prompt stylesheet and copy script to every page. The Markdown
 * transform itself goes in `markdown.processor`: `satteriPrompt()` from
 * `remark-prompt/satteri`, or `remarkPrompt` under `unified()`.
 */
export default function promptAssets(): AstroIntegrationLike {
  let root = "";
  const pages = new Set<string>();
  return {
    name: "remark-prompt",
    hooks: {
      "astro:config:setup": ({ config, injectScript, updateConfig }) => {
        root = fileURLToPath(config.root);
        injectScript("page", 'import "remark-prompt/client";');
        injectScript("page-ssr", 'import "remark-prompt/styles.css";');
        // Astro 7.5.3 leaves "page-ssr" scripts out of pages that integrations
        // add, such as all of Starlight's, so those import the styles here.
        // Where Astro adds them too, the page still loads them once.
        updateConfig({
          vite: {
            plugins: [
              {
                name: "remark-prompt:styles",
                enforce: "post",
                transform: (code, id) =>
                  pages.has(slashes(id))
                    ? {
                        code: `import ${JSON.stringify(styles)};\n${code}`,
                        map: null,
                      }
                    : undefined,
              },
            ],
          },
        });
      },
      "astro:routes:resolved": ({ routes }) => {
        for (const { origin, type, entrypoint } of routes)
          if (origin === "external" && type === "page")
            pages.add(slashes(resolve(root, entrypoint)));
      },
    },
  };
}
