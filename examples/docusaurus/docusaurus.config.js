import remarkPrompt from "remark-prompt";

export default {
  title: "My docs",
  url: "https://example.com",
  baseUrl: "/",
  themeConfig: { navbar: { title: "My docs" } },
  plugins: ["remark-prompt/docusaurus"],
  presets: [
    [
      "classic",
      {
        docs: { routeBasePath: "/", remarkPlugins: [remarkPrompt] },
        blog: false,
      },
    ],
  ],
};
