import { address } from "../lib/markdown.mjs";
import { CopyPage } from "./clients";

const assistants = {
  Claude: "https://claude.ai/new?q=",
  ChatGPT: "https://chatgpt.com/?prompt=",
};

/** Takes the whole page to an AI: its text, or a link the AI can read. */
export function PageActions({ markdown }) {
  const ask = `Read ${address}${markdown} and help me with it.`;
  return (
    <div className="actions">
      <CopyPage markdown={markdown} />
      {Object.entries(assistants).map(([name, start]) => (
        <a
          key={name}
          href={start + encodeURIComponent(ask)}
          target="_blank"
          rel="noreferrer"
        >
          Open in {name}
        </a>
      ))}
    </div>
  );
}
