import Details from "@theme-init/MDXComponents/Details";
import { createElement } from "react";
import { classes } from "../../core/contract.js";

const ours: string[] = [classes.details, classes.more];

/** Docusaurus's `details`, except in a prompt block, which stays plain HTML. */
export default function PromptDetails(props: { className?: string }) {
  const isOurs = props.className?.split(" ").some((it) => ours.includes(it));
  return createElement(isOurs ? "details" : Details, props);
}
