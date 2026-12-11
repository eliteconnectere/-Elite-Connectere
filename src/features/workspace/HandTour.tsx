import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";

type TourStep = {
  id: string;
  target: string;
  title: string;
  body: string;
  modes?: Array<"standard" | "elite" | "group" | "both">;
  open?: string;
  when?: "gmail-connected" | "gmail-not-connected";
};
type TourSection = "workspace" | "menu" | "settings" | "hidden";

function sectionForStep(step: TourStep): Exclude<TourSection, "hidden"> {
  if (step.id.startsWith("settings-")) return "settings";
  if (step.id === "settings-entry" || step.id.startsWith("menu-")) return "menu";
  return "workspace";
}

const DISMISS_KEY = "ec.guided-tour.dismissed.v6";
const OFF_KEY = "ec.guided-tour.off.v6";

/** Ordered walkthrough through the actual workspace and Settings controls. */
export const ELITE_TIPS: TourStep[] = [
  { id: "workspace-intro", target: "workspace-intro", title: "Welcome to your workspace", body: "This is your campaign workspace. You prepare recipients and messages here, choose how to send, validate your list, and follow campaign progress. Nothing is sent just by opening this screen." },
  { id: "standard-mode", target: "standard-mode", title: "Standard Mode", body: "Standard Mode prepares messages for you to review and send from your mail app. It does not run automated Gmail delivery.", modes: ["standard", "both"] },
  { id: "elite-mode", target: "engine", title: "Elite Engine", body: "Elite Engine sends through the Gmail profiles you connect and authorise. You control the campaign, and the workspace tracks delivery progress.", modes: ["elite", "group", "both"] },
  { id: "group-mode", target: "group-mode", title: "CC/BCC Group Mode", body: "Group Mode sends one shared message to a group through an authorised Gmail profile. BCC keeps recipient addresses private.", modes: ["group", "both"] },
  { id: "recipients", target: "recipients", title: "1. Add your recipients", body: "Paste email addresses or import a recipient list here. You can edit the list before validating it." },
  { id: "smart-fill", target: "smartfill", title: "2. Smart Fill", body: "Smart Fill helps organise and complete recipient information. You can also continue with a manually prepared list." },
  { id: "message", target: "templates", title: "3. Prepare your message", body: "Write your subject and message body here. Check the content carefully before sending. Personalisation fields work only when the matching recipient information is available." },
  { id: "validate", target: "validate", title: "4. Validate your list", body: "Validate & Clean List checks the recipient list before a campaign. Review invalid, duplicate or risky addresses before continuing." },
  { id: "pace", target: "pace", title: "5. Set your sending pace", body: "Choose the delay between messages. The available pace and sending rules depend on your selected mode and account limits.", modes: ["elite", "group", "both"] },
  { id: "profiles", target: "gmail-selector", title: "Open your Gmail profiles", body: "Tap the current Gmail account row or its chevron to expand the list of connected accounts. You can switch the active sending profile from this list.", modes: ["elite", "group", "both"], when: "gmail-connected" },
  { id: "gmail-add", target: "gmail-add", title: "Connect another Gmail account", body: "After expanding your Gmail profile list, use Connect Gmail profile to add another authorised sending account. Each account has its own daily sending target.", modes: ["elite", "group", "both"], when: "gmail-connected" },
  { id: "gmail-target", target: "gmail-target", title: "Set your Gmail daily sending target", body: "Each connected Gmail profile has a daily target. Where your current plan allows custom targets, use the target control beside that profile to adjust its daily amount. The available maximum depends on your plan; if the control is locked, the app will show the eligible upgrade. Changing the target does not increase Gmail's own sending limits.", modes: ["elite", "group", "both"], when: "gmail-connected" },
  { id: "connect", target: "connect", title: "Connect your Gmail account", body: "Tap Connect Gmail profile, choose the correct Google account, and approve the permissions requested by Google. Return here and check that the profile appears.", modes: ["elite", "group", "both"], when: "gmail-not-connected" },
  { id: "execute", target: "execute", title: "7. Start a campaign", body: "Execute Campaign begins the campaign after the required checks and confirmations. Review the recipient count and message before confirming.", modes: ["elite", "group", "both"] },
  { id: "progress", target: "progress", title: "8. Monitor campaign progress", body: "Follow sent, pending and campaign status here. Pause or resume when the controls allow it; do not restart a campaign just because progress is taking time.", modes: ["elite", "group", "both"] },
  { id: "menu", target: "menu", title: "Workspace menu", body: "The menu contains your workspace tools, Settings, subscription and account options. Continue and the tour will open it for you.", open: "root" },
  { id: "menu-quarantine", target: "menu-quarantine", title: "Recipient Quarantine", body: "Review excluded, risky or invalid leads here. Quarantined recipients are kept separate from the active sending list." },
  { id: "menu-activity", target: "menu-activity", title: "Activity History", body: "Review recorded workspace events. Clearing this activity feed is separate from deleting campaign records." },
  { id: "menu-planner", target: "menu-planner", title: "Planner & Notes", body: "Keep campaign notes and plans here so you can organise your outreach work." },
  { id: "chat-search", target: "chat-search", title: "Find another member", body: "Search by a member's display name or username. Search results only include members eligible for Private Chat." },
  { id: "chat-connect-member", target: "chat-connect-member", title: "Send a connection request", body: "Choose Connect to send a request. You can cancel outgoing requests, and you cannot message someone until a connection is accepted." },
  { id: "chat-accept-request", target: "chat-accept-request", title: "Review connection requests", body: "Accept a request to create a private connection, or decline it if you do not want to connect." },
  { id: "chat-open-conversation", target: "chat-open-conversation", title: "Open a conversation", body: "Choose a conversation to open its message history. Unread indicators show conversations with new messages." },
  { id: "chat-message-input", target: "chat-message-input", title: "Write a private message", body: "Type your message here. Enter-to-send follows your Chat Settings; on phones, use the Send button." },
  { id: "chat-image-attach", target: "chat-image-attach", title: "Attach an image", body: "Choose an image to preview it before sending. You can add an optional caption; images must meet the app's file type and size limits." },
  { id: "chat-send-message", target: "chat-send-message", title: "Send or save your edit", body: "Tap this button to send a text or image. When editing one of your eligible text messages, this same button saves the edit." },
  { id: "chat-message-bubble", target: "chat-message-bubble", title: "Open message options", body: "Long-press a message (or right-click on desktop) to open its actions. You can reply, copy text, edit your own eligible message, or delete a message." },
  { id: "chat-message-actions", target: "chat-message-actions", title: "Manage a message", body: "The action sheet shows the actions available for that message. Reply quotes it in your composer; Edit is available for your own text messages within the edit window; Delete lets you remove it for yourself, and for everyone when permitted." },
  { id: "settings-protection", target: "settings-protection", title: "Duplicate-Send Protection", body: "Review the protection rules that help prevent the same recipient from receiving duplicate campaign messages." },
  { id: "settings-worker", target: "settings-worker", title: "Background Worker", body: "The optional Background Worker can continue eligible campaigns outside the open app when your account has the required add-on and the worker is enabled." },
  { id: "settings-lists", target: "settings-lists", title: "Saved Recipient Lists", body: "Find the recipient sets you have saved and load one when preparing another campaign." },
  { id: "settings-notifications", target: "settings-notifications", title: "Notifications & Sounds", body: "Choose which events can notify you and configure available sounds, vibration and phone alerts." },
  { id: "settings-ambient", target: "settings-ambient", title: "Ambient Effects", body: "Customise supported visual effects. Availability depends on your plan." },
  { id: "settings-rex", target: "settings-rex", title: "Rex Studio", body: "Where available, Rex Studio contains Rex automation preferences and device-local conversation memory." },
  { id: "settings-chat", target: "settings-chat", title: "Chat Settings", body: "Manage Private Chat preferences when Private Chat is included in your plan." },
  { id: "settings-hotspot", target: "settings-hotspot", title: "Hotspot", body: "Manage subscription sharing and invitations from Hotspot. Review who has access before approving invitations." },
  { id: "settings-guided-tour", target: "settings-guided-tour", title: "Guided Tour", body: "You can turn the walkthrough off or restart it whenever you need a refresher." },
  { id: "settings-range", target: "settings-range", title: "Campaign Range Size", body: "Set the default recipient range for new campaigns and adjust the range for the current campaign." },
  { id: "settings-support", target: "settings-support", title: "Support & Appeals", body: "Use this area to contact support, ask a question or submit an appeal." },
  { id: "settings-controls", target: "settings-controls", title: "Feature Controls", body: "Open the available workspace feature controls, such as Smart Fill, tracker and planner options." },
  { id: "settings-appearance", target: "settings-appearance", title: "Appearance Studio", body: "Customise the supported appearance options for your workspace. Some options require an eligible plan." },
  { id: "settings-subscription", target: "settings-subscription", title: "Subscription", body: "Review your current plan, renewal status, upgrades and available add-ons." },
  { id: "settings-export", target: "settings-export", title: "Export Campaign Data", body: "Download the campaign log data available to your account." },
  { id: "settings-history", target: "settings-history", title: "Clear Activity History", body: "Clear the recorded activity feed. This is separate from campaign records and does not delete your campaigns." },
  { id: "settings-erase", target: "settings-erase", title: "Erase Data", body: "This starts the account data-erasure process. Read the warning carefully and only continue if you intend to remove your data." },
  { id: "settings-account", target: "settings-account", title: "Account Management", body: "Manage account details, password security and account removal options here." },
];


type TourCategoryId = "workspace" | "gmail" | "settings" | "chat";
const TOUR_CATEGORIES: Array<{id: TourCategoryId; title: string; description: string; ids: string[]; page: "workspace" | "root" | "settings" | "private-chat" | "gmail"; mode?: "elite"}> = [
  { id: "workspace", title: "Workspace", description: "Learn the main workspace, sending modes, recipients, messages and campaign controls.", ids: ["workspace-intro","standard-mode","elite-mode","group-mode","recipients","smart-fill","message","validate","pace","execute","progress"], page: "workspace" },
  { id: "gmail", title: "Gmail & Connections", description: "Learn how to connect Gmail, manage profiles and set daily sending targets.", ids: ["profiles","gmail-add","gmail-target","connect"], page: "gmail", mode: "elite" },
  { id: "settings", title: "Settings", description: "One guided tour of Settings and its options, including Background Worker, Chat Settings, Hotspot, appearance, subscription and account controls.", ids: ELITE_TIPS.filter(s => s.id.startsWith("settings-") && !["settings-entry","settings-intro"].includes(s.id)).map(s => s.id), page: "settings" },
  { id: "chat", title: "Private Chat", description: "Learn to find members, connect, open conversations, send messages, attach images and manage messages.", ids: ["chat-search","chat-connect-member","chat-accept-request","chat-open-conversation","chat-message-input","chat-image-attach","chat-send-message","chat-message-bubble","chat-message-actions"], page: "private-chat" },
];

function readDismissed(): string[] {
  try { return JSON.parse(localStorage.getItem(DISMISS_KEY) ?? "[]"); } catch { return []; }
}

export function tourDismissed() {
  return typeof window !== "undefined" && localStorage.getItem(OFF_KEY) === "1";
}

export function setTourEnabled(on: boolean) {
  if (typeof window === "undefined") return;
  if (on) {
    localStorage.removeItem(OFF_KEY);
    localStorage.removeItem(DISMISS_KEY);
  } else {
    localStorage.setItem(OFF_KEY, "1");
  }
  window.dispatchEvent(new Event("ec:tips-reset"));
}

export function resetTour() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(DISMISS_KEY);
  localStorage.removeItem(OFF_KEY);
  window.dispatchEvent(new Event("ec:tips-reset"));
}

export function showTip(id: string) {
  window.dispatchEvent(new CustomEvent("ec:show-tip", { detail: id }));
}

export const PANEL_TIPS: Record<string, string> = {};
export function showPanelTip(_panel: string) {}

function getRect(target: string): DOMRect | null {
  if (typeof document === "undefined") return null;
  const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? r : null;
}

export function EliteTips({
  mode,
  active,
  section,
  gmailConnected,
}: {
  mode: "standard" | "elite" | "group" | "both";
  active: boolean;
  section: TourSection;
  gmailConnected: boolean;
}) {
  const [off, setOff] = useState(() => typeof window !== "undefined" ? tourDismissed() : false);
  const [forced, setForced] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<TourCategoryId | null>(null);
  const [progress, setProgress] = useState<Record<Exclude<TourSection, "hidden">, number>>({ workspace: 0, menu: 0, settings: 0 });
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [rectStepId, setRectStepId] = useState<string | null>(null);
  const autoAdvancePending = useRef(false);
  const index = section === "hidden" ? 0 : progress[section];

  // Automatically dismiss the walkthrough after five minutes without user
  // activity. A deliberate click, key press, scroll or touch restarts the timer.
  useEffect(() => {
    if (!active || off) return;
    let idleTimer = 0;
    const dismissForIdle = () => {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        localStorage.setItem(OFF_KEY, "1");
        setForced(null);
        setPickerOpen(false);
        setOff(true);
        window.dispatchEvent(new Event("ec:tour-off"));
      }, 5 * 60 * 1000);
    };
    const activityEvents: Array<keyof WindowEventMap> = ["pointerdown", "pointermove", "keydown", "touchstart", "wheel"];
    dismissForIdle();
    activityEvents.forEach(type => window.addEventListener(type, dismissForIdle, { passive: true }));
    return () => {
      window.clearTimeout(idleTimer);
      activityEvents.forEach(type => window.removeEventListener(type, dismissForIdle));
    };
  }, [active, off]);

  // Build the ordered step list from configuration only. DOM targets are measured
  // after React commits the page; querying them during render caused first-run steps
  // to disappear before their elements had mounted.
  const available = useMemo(
    () => ELITE_TIPS.filter(step =>
      section !== "hidden" &&
      (!selectedCategory || TOUR_CATEGORIES.find(c => c.id === selectedCategory)?.ids.includes(step.id)) &&
      sectionForStep(step) === section &&
      (!step.modes || step.modes.includes(mode) || step.modes.includes("both")) &&
      (!step.when || (step.when === "gmail-connected" ? gmailConnected : !gmailConnected))
    ),
    [mode, section, gmailConnected, selectedCategory],
  );

  const current = forced ? ELITE_TIPS.find(s => s.id === forced) ?? null : available[index] ?? null;

  useEffect(() => {
    const sync = () => {
      setOff(tourDismissed());
      setForced(null);
      setProgress({ workspace: 0, menu: 0, settings: 0 });
      setRect(null);
      setRectStepId(null);
    };
    const onPicker = () => { setPickerOpen(true); setForced(null); setRect(null); setOff(false); };
    const onForced = (e: Event) => {
      setForced((e as CustomEvent<string>).detail);
      setOff(false);
    };
    window.addEventListener("ec:tour-picker-open", onPicker);
    window.addEventListener("ec:tips-reset", sync);
    window.addEventListener("ec:show-tip", onForced);
    return () => {
      window.removeEventListener("ec:tour-picker-open", onPicker);
      window.removeEventListener("ec:tips-reset", sync);
      window.removeEventListener("ec:show-tip", onForced);
    };
  }, []);

  // Clicking or tapping the highlighted control advances the walkthrough
  // automatically. Capture phase ensures this still works when app controls
  // stop propagation or update their own state during the click.
  useEffect(() => {
    autoAdvancePending.current = false;
    if (!active || off || section === "hidden" || !current) return;
    const targetSelector = `[data-tour="${CSS.escape(current.target)}"]`;
    const onTargetClick = (event: MouseEvent) => {
      const clicked = event.target;
      if (!(clicked instanceof Element) || !clicked.closest(targetSelector)) return;
      if (autoAdvancePending.current) return;
      autoAdvancePending.current = true;
      window.setTimeout(() => {
        setProgress(previous => {
          if (previous[section] !== index) return previous;
          if (index >= available.length - 1) {
            localStorage.setItem(OFF_KEY, "1");
            setOff(true);
            window.dispatchEvent(new Event("ec:tour-off"));
            return previous;
          }
          return { ...previous, [section]: previous[section] + 1 };
        });
        autoAdvancePending.current = false;
      }, 0);
    };
    const onTargetContextMenu = (event: MouseEvent) => onTargetClick(event);
    document.addEventListener("click", onTargetClick, true);
    document.addEventListener("contextmenu", onTargetContextMenu, true);
    return () => {
      document.removeEventListener("click", onTargetClick, true);
      document.removeEventListener("contextmenu", onTargetContextMenu, true);
    };
  }, [active, off, section, current?.id, current?.target, index, available.length]);

  // Keep Next as an alternative for users who only want to read explanations.
  useEffect(() => {
    if (!active || off || section === "hidden" || !current) { setRect(null); setRectStepId(null); return; }
    setRect(null);
    setRectStepId(null);
    let attempts = 0;
    let timer = 0;
    const locate = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${current.target}"]`);
      const next = getRect(current.target);
      if (!next) { setRect(null); return false; }
      setRect(next);
      setRectStepId(current.id);
      if (el && (next.top < 70 || next.bottom > window.innerHeight - 80)) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return true;
    };
    if (!locate()) {
      timer = window.setInterval(() => {
        attempts += 1;
        if (locate() || attempts >= 12) {
          window.clearInterval(timer);
          if (attempts >= 12 && !forced) {
            setProgress(previous => ({ ...previous, [section]: previous[section] + 1 }));
          }
        }
      }, 250);
    }
    const update = () => locate();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      if (timer) window.clearInterval(timer);
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [active, off, section, current?.id, forced, available.length]);

  if (!active || off) return null;
  if (pickerOpen) return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/45 p-4">
      <div role="dialog" aria-modal="true" aria-label="Choose a Guided Tour category" className="max-h-[82vh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-white p-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-wider text-brand">Guided Tour</p><h2 className="mt-1 text-lg font-bold text-ink">What would you like to explore?</h2><p className="mt-1 text-xs text-ink-soft">Choose one category. Only explanations from that area will appear.</p></div><button type="button" aria-label="Close" onClick={() => setPickerOpen(false)} className="rounded-full border border-line px-3 py-1 text-sm">×</button></div>
        <div className="mt-4 grid gap-2">{TOUR_CATEGORIES.map(category => <button key={category.id} type="button" onClick={() => { setSelectedCategory(category.id); setProgress(previous => ({...previous, workspace: 0, menu: 0, settings: 0})); setPickerOpen(false); if (category.mode) window.dispatchEvent(new CustomEvent("ec:tour-mode", {detail: category.mode})); window.dispatchEvent(new CustomEvent("ec:tour-open", {detail: category.page})); }} className="rounded-xl border border-line p-3 text-left transition hover:border-brand hover:bg-soft"><span className="block text-sm font-bold text-ink">{category.title}</span><span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">{category.description}</span></button>)}</div>
      </div>
    </div>
  );
  if (section === "hidden" || !current || !rect || rectStepId !== current.id) return null;

  const finishTour = () => {
    localStorage.setItem(OFF_KEY, "1");
    setForced(null);
    setOff(true);
    window.dispatchEvent(new Event("ec:tour-off"));
  };
  const next = (event?: ReactMouseEvent<HTMLButtonElement>) => {
    // Prevent the tour control from bubbling into the highlighted page beneath it.
    event?.preventDefault();
    event?.stopPropagation();
    if (forced) { setForced(null); return; }
    if (index >= available.length - 1) {
      finishTour();
      return;
    }
    // Move to the next explanation without requiring the user to click,
    // open, or test the feature being described.
    setProgress(previous => ({ ...previous, [section]: previous[section] + 1 }));
  };
  const skip = (event?: ReactMouseEvent<HTMLButtonElement>) => {
    event?.preventDefault();
    event?.stopPropagation();
    // Skip means dismiss the entire Guided Tour, not just one step.
    finishTour();
  };
  const top = rect
    ? (rect.bottom + 176 < window.innerHeight ? rect.bottom + 12 : Math.max(12, rect.top - 194))
    : Math.max(16, Math.min(window.innerHeight * 0.35, window.innerHeight - 230));

  return (
    <>
      {rect && <>
        <div aria-hidden className="pointer-events-none fixed z-[65] rounded-xl ring-2 ring-brand ring-offset-2 transition-all" style={{ left: Math.max(4, rect.left - 4), top: Math.max(4, rect.top - 4), width: Math.min(rect.width + 8, window.innerWidth - Math.max(4, rect.left - 4)), height: rect.height + 8 }} />
        <div aria-hidden className="pointer-events-none fixed z-[66] animate-bounce text-3xl" style={{ left: Math.min(window.innerWidth - 42, Math.max(8, rect.left + rect.width / 2 - 14)), top: rect.bottom + 2 < window.innerHeight ? rect.bottom - 4 : Math.max(4, rect.top - 34) }}>👆</div>
      </>}
      <div data-ec-guided-tour="true" role="dialog" aria-modal="false" aria-label={current.title} className="fixed left-1/2 z-[75] w-[min(350px,calc(100vw-24px))] -translate-x-1/2 rounded-2xl border border-line bg-white p-4 shadow-[0_18px_50px_rgba(15,23,42,0.24)]" style={{ top }}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-brand">Elite Connectere · Guided Tour</span>
          <span className="text-[10px] font-semibold text-ink-soft">{index + 1} / {available.length}</span>
        </div>
        <h2 className="mt-2 text-[15px] font-bold text-ink">{current.title}</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{current.body}</p>
        <p className="mt-2 text-[11px] font-semibold text-brand">Tap the highlighted item to continue, or use Next.</p>
        {!rect && <p className="mt-2 text-[11px] text-ink-soft">Preparing this part of the workspace…</p>}
        <div className="mt-4 flex items-center justify-between gap-3">
          <button type="button" onClick={skip} className="rounded-full border border-line px-4 py-2 text-[12px] font-semibold text-ink">Skip Tour</button>
          <button type="button" onClick={next} className="rounded-full bg-brand px-5 py-2 text-[12px] font-bold text-white">{index >= available.length - 1 ? "Finish" : "Next"}</button>
        </div>
      </div>
    </>
  );
}
