import remarkPrompt from "remark-prompt";
import { promptOptions } from "../options.mjs";

export default {
  title: "Acme Mail",
  url: "https://remark-prompt.sohab.dev",
  baseUrl: "/docusaurus/",
  trailingSlash: true,
  markdown: { format: "detect" },
  themeConfig: {
    navbar: { title: "Acme Mail" },
    colorMode: { respectPrefersColorScheme: true },
  },
  plugins: ["remark-prompt/docusaurus"],
  presets: [
    [
      "classic",
      {
        docs: {
          routeBasePath: "/",
          sidebarPath: "./sidebars.mjs",
          remarkPlugins: [[remarkPrompt, promptOptions]],
        },
        blog: false,
        theme: { customCss: "./custom.css" },
        pages: false,
      },
    ],
  ],
};
