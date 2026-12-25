import { llmsIndex } from "../../lib/markdown.mjs";

export const dynamic = "force-static";

export const GET = () => new Response(llmsIndex());
