// For Cloudflare Pages. Answers a docs page with its Markdown when a request
// prefers it, as coding agents do. Everything else is the file as it was built.
// _routes.json keeps it away from the rest of the site.
const wantsMarkdown = (accept) => {
  const markdown = accept.indexOf("text/markdown");
  const html = accept.indexOf("text/html");
  return markdown !== -1 && (html === -1 || markdown < html);
};

const markdown = { "content-type": "text/markdown; charset=utf-8" };

const lost = `# Page not found

Every page of these docs: https://remark-prompt.sohab.dev/llms.txt
`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let response = await env.ASSETS.fetch(request);
    if (
      ["GET", "HEAD"].includes(request.method) &&
      wantsMarkdown(request.headers.get("accept") ?? "")
    ) {
      // The start page has no Markdown of its own, so it gets the first page.
      const page = url.pathname.replace(/^\/(docs)?|\/$/g, "") || "/index";
      const file = await env.ASSETS.fetch(new URL(`/docs/md${page}.md`, url));
      if (file.ok) {
        response = new Response(file.body, file);
        response.headers.set("content-type", markdown["content-type"]);
      } else if (response.status === 404)
        response = new Response(lost, { status: 404, headers: markdown });
    }
    // A response from the files can't be changed, but a copy can.
    response = new Response(response.body, response);
    response.headers.append("vary", "Accept");
    return response;
  },
};
