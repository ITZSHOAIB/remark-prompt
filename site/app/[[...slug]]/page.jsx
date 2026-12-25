import { findNeighbour } from "fumadocs-core/page-tree";
import defaultMdxComponents from "fumadocs-ui/mdx";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chameleon } from "../../components/clients";
import { source } from "../../lib/source.mjs";

export const dynamicParams = false;

export function generateStaticParams() {
  return source.generateParams();
}

export async function generateMetadata({ params }) {
  const page = source.getPage((await params).slug);
  if (!page) return {};
  const { title, description } = page.data;
  const url = `/docs${page.url}`.replace(/\/?$/, "/");
  return {
    title: `${title} | remark-prompt docs`,
    description,
    alternates: { canonical: url },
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
  const { title, heading, description, body: Content } = page.data;
  const { previous, next } = findNeighbour(source.pageTree, page.url);

  return (
    <main>
      <h1>{heading ?? title}</h1>
      <p className="lead">{description}</p>
      <div className="prose">
        <Content components={{ ...defaultMdxComponents, Chameleon }} />
      </div>
      <nav className="around" aria-label="More pages">
        {previous && <Link href={previous.url}>Back to {previous.name}</Link>}
        {next && <Link href={next.url}>Next: {next.name}</Link>}
      </nav>
    </main>
  );
}
