import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bot, Cloud, Mail, ShieldCheck, Workflow, Users } from "lucide-react";

const PAGE_TITLE = "Elite Connectere Features | AI Email Outreach & Campaign Automation";
const PAGE_DESCRIPTION = "Explore Elite Connectere: personalised email campaigns, connected Gmail accounts, Rex AI workspace assistance, cloud background processing, and shared Hotspot sending access.";

export const Route = createFileRoute("/features")({
  head: () => ({
    meta: [
      { title: PAGE_TITLE },
      { name: "description", content: PAGE_DESCRIPTION },
      { name: "robots", content: "index,follow,max-image-preview:large" },
      { property: "og:title", content: PAGE_TITLE },
      { property: "og:description", content: PAGE_DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://eliteconnectere.site/features" },
      { property: "og:image", content: "https://eliteconnectere.site/icon-512.png" },
      { property: "og:image:alt", content: "Elite Connectere brand mark" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: PAGE_TITLE },
      { name: "twitter:description", content: PAGE_DESCRIPTION },
      { name: "twitter:image", content: "https://eliteconnectere.site/icon-512.png" },
    ],
    links: [{ rel: "canonical", href: "https://eliteconnectere.site/features" }],
    scripts: [{
      type: "application/ld+json",
      children: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "@id": "https://eliteconnectere.site/#software",
        name: "Elite Connectere",
        url: "https://eliteconnectere.site/",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        description: PAGE_DESCRIPTION,
        image: "https://eliteconnectere.site/icon-512.png",
        featureList: [
          "Personalised bulk email campaign preparation",
          "Connected Gmail account management",
          "Rex AI workspace assistance",
          "Cloud Background Worker campaign processing",
          "Hotspot shared subscription sending allowance",
        ],
      }),
    }],
  }),
  component: FeaturesPage,
});

const FEATURES = [
  { icon: Mail, eyebrow: "Campaign workspace", title: "Prepare and deliver personalised campaigns", description: "Organise recipients, prepare personalised email content, validate campaign details, and manage delivery from one connected workspace." },
  { icon: Bot, eyebrow: "AI workspace agent", title: "Work alongside Rex AI", description: "Rex helps you reason through supported workspace tasks, draft content, and operate connected features. Consequential actions remain subject to the required user approval." },
  { icon: Cloud, eyebrow: "Cloud execution", title: "Keep eligible campaigns running in the cloud", description: "When the Cloud Background Worker is enabled and a campaign is successfully handed off, processing can continue without relying on an open browser tab or your device staying online." },
  { icon: Workflow, eyebrow: "Connected workflow", title: "Keep campaign work organised", description: "Move through recipient preparation, validation, personalisation, generation, and delivery while returning to the workspace to review campaign progress." },
  { icon: Users, eyebrow: "Hotspot access", title: "Share an eligible subscription's sending allowance", description: "Active paid subscribers can share sending access with other registered Elite Connectere users. Member activity counts against the subscription owner's shared allowance; Gmail connection limits remain separate." },
  { icon: ShieldCheck, eyebrow: "Account control", title: "Keep your connected workspace under your control", description: "Use your own account and connected Gmail profiles. Review the Privacy Policy for details about Google data use and the controls that apply to your account." },
];

function FeaturesPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-line/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/" className="text-sm font-extrabold tracking-tight text-ink">Elite Connectere</Link>
          <nav className="flex items-center gap-4 text-xs font-semibold text-ink-soft">
            <Link to="/learn-more" className="hover:text-brand">Learn more</Link>
            <Link to="/support" className="hover:text-brand">Support</Link>
            <Link to="/auth" className="rounded-full bg-brand px-4 py-2 text-white">Open workspace</Link>
          </nav>
        </div>
      </header>
      <section className="relative overflow-hidden border-b border-line/70">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-brand/10 via-transparent to-transparent" />
        <div className="relative mx-auto max-w-6xl px-5 py-16 sm:py-24">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-brand">The platform</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-ink sm:text-6xl">One connected workspace for thoughtful campaign delivery.</h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-ink-soft sm:text-lg">Elite Connectere brings personalised email outreach, connected Gmail accounts, Rex AI assistance, and cloud background processing into one campaign workspace.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/auth" className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-bold text-white shadow-sm">Explore the workspace <ArrowRight className="size-4" /></Link>
            <Link to="/learn-more" className="inline-flex items-center rounded-full border border-line bg-card px-5 py-3 text-sm font-semibold text-ink">How it works</Link>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-5 py-14 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-brand">Designed as one workflow</p>
          <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink sm:text-3xl">The tools behind every campaign</h2>
          <p className="mt-3 text-sm leading-6 text-ink-soft">Each capability has a clear role, from preparing campaign content to continuing eligible work through cloud execution.</p>
        </div>
        <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return <article key={feature.title} className="group rounded-2xl border border-line bg-card p-6 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-brand/40 hover:shadow-md">
              <div className="flex size-11 items-center justify-center rounded-xl bg-brand/10 text-brand"><Icon className="size-5" aria-hidden /></div>
              <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-brand">{feature.eyebrow}</p>
              <h3 className="mt-2 text-lg font-bold leading-snug text-ink">{feature.title}</h3>
              <p className="mt-3 text-sm leading-6 text-ink-soft">{feature.description}</p>
            </article>;
          })}
        </div>
      </section>
      <section className="border-y border-line bg-soft/40">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-12 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold text-ink">See how the workspace fits together</h2>
            <p className="mt-2 text-sm leading-6 text-ink-soft">Read the product guide for more detail about campaign workflows, Rex AI, cloud execution, account controls, and support.</p>
          </div>
          <Link to="/learn-more" className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-brand">Read the product guide <ArrowRight className="size-4" /></Link>
        </div>
      </section>
      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-7 text-xs text-ink-soft">
        <span>Elite Connectere · AI-powered campaign workspace</span>
        <nav className="flex flex-wrap gap-4 font-semibold">
          <Link to="/" className="hover:text-brand">Home</Link><Link to="/rex" className="hover:text-brand">Rex AI</Link><Link to="/privacy" className="hover:text-brand">Privacy</Link><Link to="/terms" className="hover:text-brand">Terms</Link><Link to="/support" className="hover:text-brand">Support</Link>
        </nav>
      </footer>
    </main>
  );
}
