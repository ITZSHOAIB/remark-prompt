import { DocsLayout } from "fumadocs-ui/layouts/docs";
import { RootProvider } from "fumadocs-ui/provider/next";
import { source } from "../lib/source.mjs";
import { PromptClient } from "./prompt-client";
import "./global.css";
import "remark-prompt/styles.css";

export const metadata = {
  title: { default: "Acme Mail", template: "%s | Acme Mail" },
  icons: "/fumadocs/logo.svg",
};

const title = (
  <>
    {/* biome-ignore lint/performance/noImgElement: a small, static logo. */}
    <img src="/fumadocs/logo.svg" alt="" width="24" height="24" />
    Acme Mail
  </>
);

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <RootProvider search={{ enabled: false }}>
          <PromptClient />
          <DocsLayout tree={source.pageTree} nav={{ title }}>
            {children}
          </DocsLayout>
        </RootProvider>
      </body>
    </html>
  );
}
