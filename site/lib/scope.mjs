/** A site's CSS, for one part of a page instead of all of it. */
export const scopeCss = (css, scope, read) => {
  const all = css.replace(/@import "(.+?)";/g, (_, path) => read(path));
  return `${scope} {\n${all.replaceAll(":root", ".remark-prompt")}\n}`;
};
