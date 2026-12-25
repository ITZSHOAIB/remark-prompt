"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const plain = (path) => path.replace(/(.)\/$/, "$1");

/** The list of pages: a sidebar on a wide screen, and a menu on a phone. */
export function Nav({ tree }) {
  const path = plain(usePathname());
  const items = tree.map(({ type, name, url }) =>
    type === "separator" ? (
      <strong key={name}>{name}</strong>
    ) : (
      <Link
        key={url}
        href={url}
        aria-current={url === path ? "page" : undefined}
      >
        {name}
      </Link>
    ),
  );
  return (
    <>
      <nav className="side" aria-label="Pages">
        {items}
      </nav>
      {/* The key closes the menu when the page changes. */}
      <details className="pages" key={path}>
        <summary>
          {tree.find(({ url }) => url === path)?.name ?? "Pages"}
        </summary>
        <nav aria-label="Pages">{items}</nav>
      </details>
    </>
  );
}
