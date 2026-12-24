import remarkPrompt from "remark-prompt";
import { promptOptions } from "../options.mjs";
import { theme } from "./prism.mjs";

export default {
  title: "Acme Mail",
  favicon: "logo.svg",
  staticDirectories: ["../brand"],
  onBrokenLinks: "throw",
  url: "https://remark-prompt.sohab.dev",
  baseUrl: "/docusaurus/",
  trailingSlash: true,
  markdown: { format: "detect" },
  themeConfig: {
    navbar: {
      title: "Acme Mail",
      logo: { src: "logo.svg", alt: "" },
    },
    prism: { theme },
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
