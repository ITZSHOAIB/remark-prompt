import Details from "@theme-init/MDXComponents/Details";
import { createElement } from "react";
import { classes } from "../../core/contract.js";

/** Docusaurus's `details`, except in a prompt block, which stays plain HTML. */
export default function PromptDetails(props: { className?: string }) {
  const ours = props.className?.split(" ").includes(classes.details);
  return createElement(ours ? "details" : Details, props);
}
