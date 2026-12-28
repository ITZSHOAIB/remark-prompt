import type { Labels } from "../core/render.js";

/** Every text of the block in Simplified Chinese, for the `labels` option. */
const zhCN: Labels = {
  title: "提示词",
  preview: "预览",
  markdown: "原文",
  copy: "复制",
  menu: "打开方式",
  open: "在 {service} 中打开",
  copyAndOpen: "复制提示词并打开 {service}",
  showAll: "展开全部",
  showLess: "收起",
  view: "视图",
  copied: "提示词已复制。",
  pasteInto: "提示词已复制，请粘贴到 {service}。",
  // Fits with one view or two.
  copyFailed: "无法复制，请手动选中提示词并复制。",
};

export default zhCN;
