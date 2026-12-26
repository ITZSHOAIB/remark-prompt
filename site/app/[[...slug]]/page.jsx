import { findNeighbour } from "fumadocs-core/page-tree";
import defaultMdxComponents from "fumadocs-ui/mdx";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chameleon } from "../../components/clients";
import { PageActions } from "../../components/page-actions";
import { PlaygroundPage } from "../../components/playground-page";
import { headingOf, markdownPath, pagePath } from "../../lib/markdown.mjs";
import { source } from "../../lib/source.mjs";

export const dynamicParams = false;

export function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata({ params }) {
  const page = source.getPage((await params).slug);
  if (!page) return {};
  const { description } = page.data;
  const title = headingOf(page);
  const url = pagePath(page);
  return {
    title: `${title} | remark-prompt docs`,
    description,
    alternates: {
      canonical: url,
      types: { "text/markdown": markdownPath(page) },
    },
    openGraph: {
      type: "article",
      title,
      description,
      url,
      images: "/share.png",
    },
    twitter: { card: "summary_large_image" },
  };
}

export default async function Page({ params }) {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  const { description, body: Content } = page.data;
  const { previous, next } = findNeighbour(source.pageTree, page.url);

  return (
    <main>
      <h1>{headingOf(page)}</h1>
      <p className="lead">{description}</p>
      <PageActions markdown={markdownPath(page)} />
      <div className="prose">
        <Content
          components={{
            ...defaultMdxComponents,
            Chameleon,
            Playground: PlaygroundPage,
          }}
        />
      </div>
      <nav className="around" aria-label="More pages">
        {previous && <Link href={previous.url}>Back to {previous.name}</Link>}
        {next && <Link href={next.url}>Next: {next.name}</Link>}
      </nav>
    </main>
  );
}
