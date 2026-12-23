import remarkPrompt from "remark-prompt";
import { promptOptions } from "../options.mjs";

export default {
  title: "remark-prompt on Docusaurus",
  url: "https://remark-prompt.sohab.dev",
  baseUrl: "/docusaurus/",
  trailingSlash: true,
  markdown: { format: "detect" },
  themeConfig: { navbar: { title: "remark-prompt on Docusaurus" } },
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
        pages: false,
      },
    ],
  ],
};
