import { source } from "./source.mjs";

export const address = "https://remark-prompt.sohab.dev";

/** Where a page is, with the slash that static hosting puts at the end. */
export const pagePath = ({ url }) => `/docs${url}`.replace(/\/?$/, "/");

/** Where the same page is as Markdown. */
export const markdownPath = ({ url }) =>
  `/docs/md${url === "/" ? "/index" : url}.md`;

export const headingOf = ({ data }) => data.heading ?? data.title;

/** A page as its author wrote it, without the parts that only the site uses. */
export async function markdownOf(page) {
  const written = await page.data.getText("raw");
  const body = written
    .replaceAll("\r\n", "\n")
    .replace(/^---\n.*?\n---\n/s, "")
    .replace(/^<\/?(?:Example|Chameleon)\b.*>\n\n?/gm, "")
    .replace(/\]\((\/[^)#]*)/g, (_, url) => `](${address}${pagePath({ url })}`);
  return `# ${headingOf(page)}\n\n${page.data.description}\n\n${body.trim()}\n`;
}

/** The list that AI tools look for at the root of a site. */
export const llmsIndex = () => `# remark-prompt

> A remark plugin that turns a Markdown code fence into a prompt block: readers copy it, or open it in Claude, ChatGPT, Cursor and other assistants.

## Docs

${source
  .getPages()
  .map(
    (page) =>
      `- [${headingOf(page)}](${address}${markdownPath(page)}): ${page.data.description}`,
  )
  .join("\n")}

## More

- [README](https://github.com/ITZSHOAIB/remark-prompt#readme): Every option, theme and CSS variable
`;
