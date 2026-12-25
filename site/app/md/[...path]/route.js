import { markdownOf, markdownPath } from "../../../lib/markdown.mjs";
import { source } from "../../../lib/source.mjs";

export const dynamicParams = false;

const start = "/docs/md/";

export const generateStaticParams = () =>
  source.getPages().map((page) => ({
    path: markdownPath(page).slice(start.length).split("/"),
  }));

export async function GET(_, { params }) {
  const path = start + (await params).path.join("/");
  const page = source.getPages().find((page) => markdownPath(page) === path);
  return new Response(await markdownOf(page));
}
