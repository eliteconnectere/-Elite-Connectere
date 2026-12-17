import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const PAGE_TITLE = "App Screenshots | Elite Connectere";
const PAGE_DESCRIPTION =
  "Explore Elite Connectere product screenshots: the AI email outreach workspace, Rex AI workspace agent, private chat, personalisation studios, and Cloud Background Worker.";
const SCREENSHOT_SEO_IMAGES = [
  {
    url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547340419-img-5463.png",
    title: "Elite Connectere Workspace Overview",
    description: "A look inside the Elite Connectere campaign workspace, where users organise outreach and manage connected campaign tools.",
  },
  {
    url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547362762-img-5464.png",
    title: "Workspace Shortcuts and Productivity Tools",
    description: "Quick access to workspace shortcuts and tools designed to make campaign preparation and everyday navigation easier.",
  },
  {
    url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547409504-img-5465.png",
    title: "Meet Rex, the Elite Connectere AI Workspace Agent",
    description: "Meet Rex, the built-in AI workspace agent that helps users reason through supported tasks and work with connected features.",
  },
  {
    url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547435215-img-5467.png",
    title: "Private Chat in the Elite Connectere Workspace",
    description: "A private workspace conversation area for focused communication within Elite Connectere.",
  },
  {
    url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547450765-img-5468.png",
    title: "Workspace Appearance Studio",
    description: "Personalise the look and feel of the Elite Connectere workspace with the Appearance Studio.",
  },
  {
    url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547399296-img-5469.png",
    title: "Ambient Effects Studio",
    description: "Explore ambient visual effects that let users customise the atmosphere of their Elite Connectere workspace.",
  },
  {
    url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547421335-img-5470.png",
    title: "Cloud Background Worker Settings",
    description: "Manage the Cloud Background Worker, which can process eligible campaigns after they have been successfully handed off.",
  },
  {
    url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547651867-img-5383.png",
    title: "Elite Connectere Product Interface — Screenshot 8",
    description: "A published view of the Elite Connectere product interface, showing workspace tools for preparing and managing email outreach campaigns.",
  },
  {
    url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547619894-img-5378.png",
    title: "Elite Connectere Product Interface — Screenshot 9",
    description: "An additional view of the Elite Connectere workspace, highlighting the platform's tools for organising and managing campaign work.",
  },
];
const OWNER_EMAIL = "eliteconnectere@gmail.com";
type Screenshot = {
  id: string;
  title: string;
  description: string;
  alt_text: string;
  filename: string;
  storage_path: string;
  public_url: string;
  published: boolean;
  sort_order: number;
  created_at: string;
};

const PUBLIC_SCREENSHOTS: Screenshot[] = [
  { id: "48253838-e5c9-4c56-acfb-84b31f715035", title: "Elite Connectere Workspace Overview", description: "A look inside the Elite Connectere campaign workspace, where users organise outreach and manage connected campaign tools.", alt_text: "Elite Connectere workspace interface showing the main campaign workspace and navigation.", filename: "img-5463.png", storage_path: "1797547340419-img-5463.png", public_url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547340419-img-5463.png", published: true, sort_order: 0, created_at: "2026-12-17T22:42:22.323Z" },
  { id: "31378fb4-44d7-43b4-8cd1-329ad32c0aa2", title: "Workspace Shortcuts and Productivity Tools", description: "Quick access to workspace shortcuts and tools designed to make campaign preparation and everyday navigation easier.", alt_text: "Elite Connectere workspace shortcuts and productivity tools for managing email outreach.", filename: "img-5464.png", storage_path: "1797547362762-img-5464.png", public_url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547362762-img-5464.png", published: true, sort_order: 1, created_at: "2026-12-17T22:42:46.948Z" },
  { id: "6bc785f5-378c-4238-9451-ea90f70a31da", title: "Meet Rex, the Elite Connectere AI Workspace Agent", description: "Meet Rex, the built-in AI workspace agent that helps users reason through supported tasks and work with connected features.", alt_text: "Rex AI workspace agent interface inside Elite Connectere.", filename: "img-5465.png", storage_path: "1797547409504-img-5465.png", public_url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547409504-img-5465.png", published: true, sort_order: 2, created_at: "2026-12-17T22:43:30.477Z" },
  { id: "0aede659-2119-4453-ba53-352f56ffb214", title: "Private Chat in the Elite Connectere Workspace", description: "A private workspace conversation area for focused communication within Elite Connectere.", alt_text: "Private Chat interface in the Elite Connectere workspace.", filename: "img-5467.png", storage_path: "1797547435215-img-5467.png", public_url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547435215-img-5467.png", published: true, sort_order: 3, created_at: "2026-12-17T22:43:56.195Z" },
  { id: "ea6674ae-cb9b-42c2-b6a2-69183c511236", title: "Workspace Appearance Studio", description: "Personalise the look and feel of the Elite Connectere workspace with the Appearance Studio.", alt_text: "Elite Connectere Workspace Appearance Studio for personalising the workspace.", filename: "img-5468.png", storage_path: "1797547450765-img-5468.png", public_url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547450765-img-5468.png", published: true, sort_order: 4, created_at: "2026-12-17T22:44:11.772Z" },
  { id: "6e396e28-52cb-4972-bebf-2a4a8280476a", title: "Ambient Effects Studio", description: "Explore ambient visual effects that let users customise the atmosphere of their Elite Connectere workspace.", alt_text: "Elite Connectere Ambient Effects Studio interface.", filename: "img-5469.png", storage_path: "1797547399296-img-5469.png", public_url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547399296-img-5469.png", published: true, sort_order: 5, created_at: "2026-12-17T22:43:20.732Z" },
  { id: "8bacae96-8a2f-4ed5-aa4e-f3b136ee17b4", title: "Cloud Background Worker Settings", description: "Manage the Cloud Background Worker, which can process eligible campaigns after they have been successfully handed off.", alt_text: "Elite Connectere Cloud Background Worker settings for cloud-based campaign processing.", filename: "img-5470.png", storage_path: "1797547421335-img-5470.png", public_url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547421335-img-5470.png", published: true, sort_order: 6, created_at: "2026-12-17T22:43:42.262Z" },
  { id: "9cbac6c0-497c-453d-96fd-e1af58247a10", title: "Elite Connectere Product Interface — Screenshot 9", description: "An additional view of the Elite Connectere workspace, highlighting the platform's tools for organising and managing campaign work.", alt_text: "An additional screenshot of the Elite Connectere workspace and campaign management interface.", filename: "img-5378.png", storage_path: "1797547619894-img-5378.png", public_url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547619894-img-5378.png", published: true, sort_order: 7, created_at: "2026-12-17T22:47:01.681Z" },
  { id: "2036e5f4-10a7-471b-9e97-7f14e7a28ad4", title: "Elite Connectere Product Interface — Screenshot 8", description: "A published view of the Elite Connectere product interface, showing workspace tools for preparing and managing email outreach campaigns.", alt_text: "A screenshot of the Elite Connectere product interface and email outreach workspace.", filename: "img-5383.png", storage_path: "1797547651867-img-5383.png", public_url: "https://rxpvttdhayzrpzcgpxyw.supabase.co/storage/v1/object/public/app-screenshots/1797547651867-img-5383.png", published: true, sort_order: 8, created_at: "2026-12-17T22:47:32.989Z" },
];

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
      { name: "twitter:title", content: PAGE_TITLE },
      { name: "twitter:description", content: PAGE_DESCRIPTION },
      { name: "twitter:image", content: "https://eliteconnectere.site/icon-512.png" },
    ],
    links: [{ rel: "canonical", href: "https://eliteconnectere.site/screenshots" }],
    scripts: [{
      type: "application/ld+json",
      children: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: PAGE_TITLE,
        description: PAGE_DESCRIPTION,
        url: "https://eliteconnectere.site/screenshots",
        mainEntity: {
          "@type": "ItemList",
          itemListElement: SCREENSHOT_SEO_IMAGES.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            item: {
              "@type": "ImageObject",
              name: item.title,
              description: item.description,
              caption: item.description,
              contentUrl: item.url,
              thumbnailUrl: item.url,
            },
          })),
        },
      }),
    }],
  }),
  component: ScreenshotsPage,
});

function ScreenshotsPage() {
  const [screenshots, setScreenshots] = useState<Screenshot[]>(PUBLIC_SCREENSHOTS);
  const [isOwner, setIsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [altText, setAltText] = useState("");
  const [published, setPublished] = useState(true);
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function loadScreenshots() {
    setLoading(true);
    const [{ data: userData }, { data, error }] = await Promise.all([
      supabase.auth.getUser(),
      (supabase as any)
        .from("app_screenshots")
        .select("id,title,description,alt_text,filename,storage_path,public_url,published,sort_order,created_at")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
    ]);
    setIsOwner(userData.user?.email?.toLowerCase() === OWNER_EMAIL);
    if (error) {
      console.error("Could not load app screenshots:", error);
      toast.error("We couldn't load the screenshots right now.");
    } else {
      setScreenshots((data ?? []) as Screenshot[]);
    }
    setLoading(false);
  }

  useEffect(() => {
    void loadScreenshots();
    const { data } = supabase.auth.onAuthStateChange(() => {
      void loadScreenshots();
    });
    return () => data.subscription.unsubscribe();
  }, []);

  function chooseFile(nextFile?: File) {
    if (!nextFile) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(nextFile.type)) {
      toast.error("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (nextFile.size > 10 * 1024 * 1024) {
      toast.error("Each image must be 10 MB or smaller.");
      return;
    }
    setFile(nextFile);
    if (!title.trim()) {
      setTitle(nextFile.name.replace(/\\.[^.]+$/, "").replace(/[-_]+/g, " "));
    }
    if (!altText.trim()) setAltText(nextFile.name.replace(/\\.[^.]+$/, "").replace(/[-_]+/g, " "));
  }

  async function uploadScreenshot(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !title.trim() || !altText.trim()) {
      toast.error("Choose an image and add its title and accessibility description.");
      return;
    }
    setUploading(true);
    const safeBase = file.name
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9.-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase();
    const path = `${Date.now()}-${safeBase || "elite-connectere-screenshot"}`;
    try {
      const { data: stored, error: uploadError } = await supabase.storage
        .from("app-screenshots")
        .upload(path, file, { contentType: file.type, cacheControl: "31536000", upsert: false });
      if (uploadError) throw uploadError;
      const { data: publicData } = supabase.storage.from("app-screenshots").getPublicUrl(stored.path);
      const { error: insertError } = await (supabase as any).from("app_screenshots").insert({
        title: title.trim(),
        description: description.trim(),
        alt_text: altText.trim(),
        filename: safeBase || file.name,
        storage_path: stored.path,
        public_url: publicData.publicUrl,
        published,
        sort_order: screenshots.length,
      });
      if (insertError) {
        await supabase.storage.from("app-screenshots").remove([stored.path]);
        throw insertError;
      }
      toast.success(published ? "Screenshot published." : "Screenshot saved as a draft.");
      setFile(null);
      setTitle("");
      setDescription("");
      setAltText("");
      setPublished(true);
      await loadScreenshots();
    } catch (error) {
      console.error("Screenshot upload failed:", error);
      toast.error(error instanceof Error ? error.message : "The image could not be uploaded.");
    } finally {
      setUploading(false);
    }
  }

  async function deleteScreenshot(item: Screenshot) {
    if (!window.confirm(`Delete “${item.title}” from the gallery?`)) return;
    const { error: rowError } = await (supabase as any).from("app_screenshots").delete().eq("id", item.id);
    if (rowError) {
      toast.error("The screenshot could not be deleted.");
      return;
    }
    const { error: fileError } = await supabase.storage.from("app-screenshots").remove([item.storage_path]);
    if (fileError) console.warn("Screenshot record deleted but file cleanup failed:", fileError);
    toast.success("Screenshot deleted.");
    setScreenshots((current) => current.filter((entry) => entry.id !== item.id));
  }

  async function togglePublished(item: Screenshot) {
    const { error } = await (supabase as any)
      .from("app_screenshots")
      .update({ published: !item.published })
      .eq("id", item.id);
    if (error) {
      toast.error("The publishing status could not be changed.");
      return;
    }
    setScreenshots((current) =>
      current.map((entry) => entry.id === item.id ? { ...entry, published: !entry.published } : entry),
    );
    toast.success(item.published ? "Screenshot moved to drafts." : "Screenshot published.");
  }

  const visibleScreenshots = screenshots.filter((item) => item.published || isOwner);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-line/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/" className="text-sm font-extrabold tracking-tight text-ink">Elite Connectere</Link>
          <Link to="/features" className="text-xs font-semibold text-ink-soft hover:text-brand">Product overview</Link>
        </div>
      </header>
      <section className="mx-auto max-w-5xl px-5 py-12 sm:py-16">
        <Link to="/" className="inline-flex items-center gap-2 text-xs font-semibold text-ink-soft hover:text-brand">
          <ArrowLeft className="size-3.5" /> Back to home
        </Link>
        <p className="mt-8 text-[11px] font-bold uppercase tracking-[0.22em] text-brand">Inside the platform</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">App Screenshots</h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-ink-soft">{PAGE_DESCRIPTION}</p>

        {isOwner && (
          <section className="mt-10 rounded-3xl border border-line bg-card p-5 shadow-sm sm:p-7">
            <div className="flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                <ImagePlus className="size-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-ink">Add screenshots</h2>
                <p className="mt-1 text-sm leading-6 text-ink-soft">
                  Choose images from your phone or computer, add clear descriptions, then publish them to this page.
                </p>
              </div>
            </div>
            <form onSubmit={uploadScreenshot} className="mt-6 space-y-4">
              <label className="block cursor-pointer rounded-2xl border-2 border-dashed border-line bg-background px-4 py-7 text-center transition hover:border-brand/50">
                {previewUrl ? (
                  <img src={previewUrl} alt="Selected screenshot preview" className="mx-auto max-h-64 max-w-full rounded-xl object-contain" />
                ) : (
                  <>
                    <UploadCloud className="mx-auto size-8 text-brand" />
                    <span className="mt-3 block text-sm font-semibold text-ink">Choose an image</span>
                    <span className="mt-1 block text-xs text-ink-soft">JPG, PNG or WebP · up to 10 MB</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(event) => chooseFile(event.currentTarget.files?.[0])}
                />
              </label>
              {file && (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-background px-3 py-2 text-xs text-ink-soft">
                  <span className="min-w-0 truncate">{file.name}</span>
                  <button type="button" onClick={() => setFile(null)} className="rounded-lg p-1 text-ink-soft hover:bg-line/50" aria-label="Remove selected image">
                    <X className="size-4" />
                  </button>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-ink">
                  Image title
                  <input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={100} placeholder="e.g. Elite Engine Workspace" className="mt-2 w-full rounded-xl border border-line bg-background px-3 py-3 text-sm font-normal outline-none focus:border-brand" />
                </label>
                <label className="block text-xs font-semibold text-ink">
                  Image description (for search and accessibility)
                  <input value={altText} onChange={(event) => setAltText(event.target.value)} required maxLength={180} placeholder="Describe what the screenshot shows" className="mt-2 w-full rounded-xl border border-line bg-background px-3 py-3 text-sm font-normal outline-none focus:border-brand" />
                </label>
              </div>
              <label className="block text-xs font-semibold text-ink">
                Short caption <span className="font-normal text-ink-soft">(optional)</span>
                <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} maxLength={300} placeholder="Add a little context about this feature." className="mt-2 w-full resize-y rounded-xl border border-line bg-background px-3 py-3 text-sm font-normal outline-none focus:border-brand" />
              </label>
              <label className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={published} onChange={(event) => setPublished(event.target.checked)} className="size-4 accent-[var(--brand)]" />
                Publish immediately
              </label>
              <button type="submit" disabled={uploading || !file} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
                {uploading ? <Loader2 className="size-4 animate-spin" /> : <UploadCloud className="size-4" />}
                {uploading ? "Uploading…" : published ? "Upload and publish" : "Save as draft"}
              </button>
            </form>
          </section>
        )}

        <div className="mt-10">
          {loading && !visibleScreenshots.length ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-soft"><Loader2 className="size-4 animate-spin" /> Loading screenshots…</div>
          ) : visibleScreenshots.length ? (
            <div className="grid gap-6 sm:grid-cols-2">
              {visibleScreenshots.map((item, index) => (
                <article key={item.id} className="overflow-hidden rounded-2xl border border-line bg-card">
                  <a
                    href={item.public_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open full-size image: ${item.title}`}
                    className="block cursor-zoom-in"
                  >
                    <img
                      src={item.public_url}
                      alt={item.alt_text}
                      title={item.title}
                      loading={index === 0 ? "eager" : "lazy"}
                      decoding="async"
                      className="aspect-[16/10] w-full bg-background object-contain"
                    />
                  </a>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="font-bold text-ink">{item.title}</h2>
                        {item.description && <p className="mt-1 text-sm leading-6 text-ink-soft">{item.description}</p>}
                      </div>
                      {isOwner && <span className={item.published ? "shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700" : "shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700"}>{item.published ? "Published" : "Draft"}</span>}
                    </div>
                    {isOwner && (
                      <div className="mt-4 flex items-center gap-3 border-t border-line pt-3">
                        <button type="button" onClick={() => void togglePublished(item)} className="text-xs font-semibold text-brand hover:underline">{item.published ? "Unpublish" : "Publish"}</button>
                        <button type="button" onClick={() => void deleteScreenshot(item)} className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"><Trash2 className="size-3.5" /> Delete</button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-card px-6 py-12 text-center sm:py-16">
              <ImageIcon className="mx-auto size-8 text-brand" aria-hidden="true" />
              <h2 className="mt-4 text-lg font-bold text-ink">Screenshots are coming soon</h2>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-ink-soft">
                Original views of the Elite Connectere workspace and its features will appear here as they are published.
              </p>
            </div>
          )}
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
