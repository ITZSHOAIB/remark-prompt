// Code colors as CSS variables, set in custom.css. Docusaurus switches between two
// themes only once its scripts have loaded, so before that, code would show in the
// light colors on a dark page.
const colors = {
  comment: ["comment", "prolog"],
  string: ["string", "attr-value", "inserted", "code"],
  keyword: ["keyword", "tag", "title", "operator"],
  name: ["function", "attr-name", "property", "class-name", "url"],
  number: ["number", "boolean", "constant"],
};

export const theme = {
  plain: {
    color: "var(--ifm-font-color-base)",
    backgroundColor: "var(--ifm-pre-background)",
  },
  styles: Object.entries(colors).map(([name, types]) => ({
    types,
    style: { color: `var(--acme-code-${name})` },
  })),
};
