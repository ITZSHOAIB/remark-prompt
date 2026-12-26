"use client";

import { createMarkdownRenderer } from "fumadocs-core/content/md";
import { CodeBlock, Pre } from "fumadocs-ui/components/codeblock";
import { useEffect, useMemo, useRef, useState } from "react";
import remarkPrompt from "remark-prompt";
import { skins } from "../../demo/src/looks.js";
import {
  assistants,
  codeOf,
  colors,
  skinOf,
  start,
} from "../lib/playground.mjs";
import { scopeCss } from "../lib/scope.mjs";
import { Chameleon } from "./clients";
import "./playground.css";

const themes = {
  "": "None",
  card: "Card",
  line: "Line",
  minimal: "Minimal",
  terminal: "Terminal",
};

/** One choice from a few. `draw` shows what each one looks like. */
function Choice({ legend, options, value, onChange, draw, children }) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      {Object.entries(options).map(([id, label]) => (
        <label key={id}>
          <input
            type="radio"
            name={legend}
            checked={value === id}
            onChange={() => onChange(id)}
          />
          {draw?.(id)}
          <span>{label}</span>
        </label>
      ))}
      {children}
    </fieldset>
  );
}

function ColorChoice({ legend, value, onChange }) {
  const ready = Object.fromEntries(
    Object.entries(colors).map(([name, color]) => [color, name]),
  );
  return (
    <Choice
      legend={legend}
      options={{ "": "Your site’s", ...ready }}
      value={value}
      onChange={onChange}
      draw={(color) => color && <i style={{ background: color }} />}
    >
      <label className="own" data-on={value && !ready[value] ? "" : undefined}>
        <input
          type="color"
          value={value || "#2f5a00"}
          onChange={({ target }) => onChange(target.value)}
          aria-label={`${legend}: your own color`}
        />
        <span aria-hidden="true">Your own</span>
      </label>
    </Choice>
  );
}

function Buttons({ list, onChange }) {
  const [said, say] = useState("");
  // Moving or removing a row would lose the reader's place.
  const next = useRef();
  useEffect(() => {
    if (next.current) document.getElementById(next.current)?.focus();
    next.current = undefined;
  });
  const move = (at, to) => {
    if (to < 0 || to >= list.length) return;
    const moved = list.toSpliced(at, 1).toSpliced(to, 0, list[at]);
    next.current = document.activeElement.id;
    say(`${assistants[list[at].id]} is number ${to + 1} of ${list.length}`);
    onChange(moved);
  };
  const rest = Object.keys(assistants).filter(
    (id) => !list.some((button) => button.id === id),
  );
  return (
    <fieldset className="choice buttons">
      <legend>Buttons</legend>
      <ol>
        {list.map(({ id, menu }, at) => (
          <li key={id}>
            <strong>{assistants[id]}</strong>
            {id !== "copy" && (
              <label>
                <input
                  type="checkbox"
                  checked={menu}
                  onChange={() => onChange(list.with(at, { id, menu: !menu }))}
                  aria-label={`${assistants[id]} in the menu`}
                />
                <span aria-hidden="true">In menu</span>
              </label>
            )}
            {[
              ["up", at - 1, "↑"],
              ["down", at + 1, "↓"],
            ].map(([way, to, arrow]) => (
              <button
                key={way}
                type="button"
                id={`${way}-${id}`}
                aria-label={`Move ${assistants[id]} ${way}`}
                aria-disabled={to < 0 || to >= list.length}
                onClick={() => move(at, to)}
              >
                {arrow}
              </button>
            ))}
            <button
              type="button"
              aria-label={`Remove ${assistants[id]}`}
              onClick={() => {
                next.current = `add-${id}`;
                onChange(list.toSpliced(at, 1));
              }}
            >
              ×
            </button>
          </li>
        ))}
      </ol>
      {rest.map((id) => (
        <button
          key={id}
          type="button"
          className="add"
          id={`add-${id}`}
          aria-label={`Add ${assistants[id]}`}
          onClick={() => {
            next.current = `up-${id}`;
            onChange([...list, { id, menu: false }]);
          }}
        >
          + {assistants[id]}
        </button>
      ))}
      <p role="status" className="sr-only">
        {said}
      </p>
    </fieldset>
  );
}

/** `themeCss` has the text of each theme's stylesheet. */
export default function Playground({ themeCss }) {
  const [state, setState] = useState(start);
  const [page, setPage] = useState("light dark");
  const { options, markdown, config, css } = codeOf(state);
  const set = (name) => (value) => setState({ ...state, [name]: value });
  const choice = (name) => ({ value: state[name], onChange: set(name) });

  // A new block for new options, and the same one while people type.
  const key = JSON.stringify(options);
  const { Markdown } = useMemo(
    () =>
      createMarkdownRenderer({
        remarkPlugins: [[remarkPrompt, JSON.parse(key)]],
      }),
    [key],
  );
  const color = state.accent || state.copyColor;
  const skin = useMemo(() => (color ? skinOf(color) : skins.leaf), [color]);
  const made = { Markdown: markdown, Config: config, CSS: css };

  return (
    <div className="playground">
      <div className="stage" style={{ colorScheme: page }}>
        <Chameleon skin={skin} />
        <style>{scopeCss(css, ".stage", (path) => themeCss[path])}</style>
        <Markdown>{markdown}</Markdown>
      </div>
      <div className="controls">
        <fieldset className="choice write">
          <legend>Your prompt</legend>
          <label>
            Title
            <input
              value={state.title}
              onChange={({ target }) => set("title")(target.value)}
            />
          </label>
          <label>
            Prompt
            <textarea
              rows="6"
              value={state.prompt}
              onChange={({ target }) => set("prompt")(target.value)}
            />
          </label>
        </fieldset>
        <Buttons list={state.buttons} onChange={set("buttons")} />
        <Choice
          legend="Theme"
          options={themes}
          draw={(id) => <i className={`look ${id}`} />}
          {...choice("theme")}
        />
        <Choice
          legend="Corners"
          options={{
            "": "As they are",
            "0px": "Square",
            "0.75rem": "Soft",
            "1.5rem": "Round",
          }}
          {...choice("corners")}
        />
        <ColorChoice legend="Accent" {...choice("accent")} />
        <ColorChoice legend="Copy button" {...choice("copyColor")} />
        <Choice
          legend="Icons"
          options={{
            "": "Icons and text",
            only: "Icons only",
            none: "Text only",
          }}
          {...choice("icons")}
        />
        <Choice
          legend="Place"
          options={{ "": "Beside the title", bottom: "Below the prompt" }}
          {...choice("place")}
        />
        <Choice
          legend="Views"
          options={{
            "": "Prompt first",
            "raw,prompt": "Raw first",
            prompt: "Prompt only",
            raw: "Raw only",
          }}
          {...choice("views")}
        />
        <Choice
          legend="Page"
          options={{ "light dark": "Auto", light: "Light", dark: "Dark" }}
          value={page}
          onChange={setPage}
        />
        <button
          type="button"
          className="again"
          onClick={() => {
            setState(start);
            setPage("light dark");
          }}
        >
          Start over
        </button>
      </div>
      <div className="make">
        <h2>Copy your block</h2>
        <p>
          {config || css
            ? "Paste each part where its title says. Together they make the block above."
            : "This block needs only Markdown. Change something, and its code shows up here."}
        </p>
        {Object.entries({
          Markdown: "Markdown, in any page",
          Config: "Config, where you added the plugin",
          CSS: "CSS, in your site’s own file",
        }).map(
          ([name, title]) =>
            made[name] && (
              <CodeBlock key={name} title={title}>
                <Pre>
                  <code>{made[name]}</code>
                </Pre>
              </CodeBlock>
            ),
        )}
      </div>
    </div>
  );
}
