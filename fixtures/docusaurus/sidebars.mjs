import { groups } from "../pages.mjs";

// Only the demo pages. The test pages are reached by address.
export default {
  docs: groups.map(({ label, pages }) => ({
    type: "category",
    label,
    items: pages,
    collapsible: false,
  })),
};
