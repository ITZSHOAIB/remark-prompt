import { RootProvider } from "fumadocs-ui/provider/next";
import { Clients } from "../components/clients";
import { Nav } from "../components/nav";
import SearchDialog, { SearchButton } from "../components/search";
import { source } from "../lib/source.mjs";
import "./global.css";

export const metadata = {
  metadataBase: new URL("https://remark-prompt.sohab.dev"),
  icons: "/icon.svg",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <RootProvider search={{ SearchDialog }}>
          <Clients />
          <header className="bar">
            {/* The landing page is another app, at the root. */}
            <a className="brand" href="/">
              {/* biome-ignore lint/performance/noImgElement: a small, static logo. */}
              <img src="/icon.svg" alt="" width="26" height="26" />
              remark-prompt
            </a>
            <a href="https://github.com/ITZSHOAIB/remark-prompt">GitHub</a>
            <SearchButton />
          </header>
          <div className="shell">
            <Nav
              tree={source.pageTree.children.map(({ type, name, url }) => ({
                type,
                name,
                url,
              }))}
            />
            {children}
          </div>
        </RootProvider>
      </body>
    </html>
  );
}
