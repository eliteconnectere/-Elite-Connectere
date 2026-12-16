import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Image as ImageIcon } from "lucide-react";

const PAGE_TITLE = "App Screenshots | Elite Connectere";
const PAGE_DESCRIPTION = "Explore the Elite Connectere app interface, including its email campaign workspace, Rex AI tools, and connected campaign features.";

export const Route = createFileRoute("/screenshots")({
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: "description", content: PAGE_DESCRIPTION },
      { name: "robots", content: "index,follow,max-image-preview:large" },
      { property: "og:title", content: PAGE_TITLE },
      { property: "og:description", content: PAGE_DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://eliteconnectere.site/screenshots" },
      { property: "og:image", content: "https://eliteconnectere.site/icon-512.png" },
      { property: "og:image:alt", content: "Official Elite Connectere brand mark" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://eliteconnectere.site/icon-512.png" },
    ],
    links: [{ rel: "canonical", href: "https://eliteconnectere.site/screenshots" }],
  }),
  component: ScreenshotsPage,
});

function ScreenshotsPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-line/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/" className="text-sm font-extrabold tracking-tight text-ink">Elite Connectere</Link>
          <Link to="/features" className="text-xs font-semibold text-ink-soft hover:text-brand">Product overview</Link>
        </div>
      </header>
      <section className="mx-auto max-w-5xl px-5 py-16 sm:py-24">
        <Link to="/" className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft hover:text-brand">
          <ArrowLeft className="size-3.5" /> Back to home
        </Link>
        <p className="mt-8 text-[11px] font-bold uppercase tracking-[0.22em] text-brand">Inside the platform</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">App Screenshots</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-ink-soft">{PAGE_DESCRIPTION}</p>
        <div className="mt-10 rounded-2xl border border-line bg-card p-8 text-center sm:p-12">
          <ImageIcon className="mx-auto size-8 text-brand" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-bold text-ink">The original app images are being prepared</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-ink-soft">
            This page is ready for the original Elite Connectere interface screenshots. They will be displayed here as individual images with descriptive filenames and accessibility text once the original image files are available.
          </p>
        </div>
      </section>
      <footer className="border-t border-line/70 px-5 py-6 text-center text-xs text-ink-soft">
        <Link to="/" className="hover:text-brand">Elite Connectere</Link>
        <span className="mx-2">·</span>
        <Link to="/features" className="hover:text-brand">Product overview</Link>
      </footer>
    </main>
  );
}
