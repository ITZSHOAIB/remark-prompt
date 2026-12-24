// The editor's own build of the page: the same plugins a docs site runs, in the
// browser. Loaded only when the reader comes near the editor.
import rehypeStringify from "rehype-stringify";
import remarkDirective from "remark-directive";
import remarkParse from "remark-parse";
import remarkPrompt from "remark-prompt/index.js";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

const pipeline = unified()
  .use(remarkParse)
  .use(remarkDirective)
  .use(remarkPrompt)
  .use(remarkRehype)
  .use(rehypeStringify);

// HTML in the Markdown is left out, so typed text can't run anything.
export function render(markdown) {
  const file = pipeline.processSync(markdown);
  return {
    html: String(file).replace(/remark-prompt-(\d)/g, "live-prompt-$1"),
    warnings: file.messages.map(({ reason }) => reason),
  };
}
