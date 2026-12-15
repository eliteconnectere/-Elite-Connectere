/**
 * Registration-based 15-day free trial.
 * Rex AI and Background Worker are included for the first five days only.
 */
export const COMMUNITY_PROMO = {
  maxGmailProfiles: 25,
  chatDrainMinutes: 40,
  chatRefillFactor: 0.35,
  endsLabel: "15 days from your account registration date",
  headline: "YOUR 15-DAY FREE TRIAL",
  subheading: "Explore Elite Connectere for 15 days, with Rex AI and Background Worker included for your first 5 days.",
  privilegeTitle: "YOUR FREE TRIAL",
  privilegeLead: "15 DAYS TO EXPLORE ELITE CONNECTERE",
  welcomeTitle: "WELCOME TO ELITE CONNECTERE",
  welcomeBody: [
    "Welcome to Elite Connectere! Your 15-day free trial has started.",
    "Bring your outreach, campaigns, and connected Gmail accounts together in one organised workspace.",
    "Create campaigns, manage your contacts, and explore the tools designed to make your everyday work easier.",
    "Rex AI and Background Worker are also included during your first five days, so you can experience the advanced tools from the start.",
  ],
  giftTitle: "YOUR FREE TRIAL INCLUDES",
  giftIntro:
    "Enjoy 15 days of access to the trial features, including up to 25 Gmail connections and campaign tools. You can send up to 3,000 recipient emails per rolling 24 hours during the trial. Rex AI and Background Worker are available for your first 5 days only. Background Worker can send campaigns in the cloud while you are away from the app.",
  giftItems: [
    {
      icon: "🧠",
      title: "Rex AI — First 5 Days",
      body: "Ask questions, organise your ideas, prepare campaigns, and get help with supported workspace tasks. Rex AI remains available after day 5 with an eligible subscription.",
    },
    {
      icon: "📧",
      title: "Up to 25 Gmail Connections",
      body: "Connect and manage up to 25 Gmail accounts during your 15-day free trial.",
    },
    {
      icon: "⚙️",
      title: "Background Worker — First 5 Days",
      body: "Run campaigns in the cloud even when you close the app or go offline. Includes up to 3,000 recipient emails per rolling 24 hours during your free trial. After day 5, an eligible subscription or worker add-on is required.",
    },
  ],
  promiseTitle: "OUR PROMISE TO YOU",
  promiseBody: [
    "We believe powerful tools should come with clarity, transparency, and respect for the people using them.",
    "Your information and workspace remain under your control. You can explore the features and decide which tools best support your work.",
  ],
  afterTitle: "WHAT HAPPENS AFTER YOUR FREE TRIAL?",
  afterBody: [
    "Your free trial lasts 15 days from the date you registered.",
    "Rex AI and Background Worker access included with the trial ends after the first 5 days. Other trial features remain available until your 15-day trial expires.",
    "After day 15, subscription requirements apply. You can continue using paid features by choosing a suitable plan or add-on.",
    "Your saved workspace information remains intact when the trial ends.",
  ],
  closingTitle: "ENJOY YOUR FREE TRIAL",
  closingBody: [
    "Take your time, explore the workspace, and make the most of your 15 days.",
    "We’re glad to have you with us.",
    "Welcome to Elite Connectere. Welcome to a better way of working.",
  ],
  signOff: "— The Bloodline 💯",
  notes: [
    "Enjoy 15 days of free-trial workspace access, including up to 25 Gmail connections and up to 3,000 recipient emails per rolling 24 hours.",
    "Rex AI and Background Worker are included only for the first 5 days. After day 5, an eligible subscription or worker add-on is required.",
  ],
} as const;

/** Safe fallback when a caller has not supplied the server-calculated expiry. */
export function communityPromoEndsAt(): string {
  return new Date().toISOString();
}

/** Whole days left until the 15-day free trial ends (0 on last day). */
export function communityPromoDaysLeft(now = new Date()): number {
  const end = new Date(communityPromoEndsAt()).getTime();
  const ms = end - now.getTime();
  if (ms <= 0) return 0;
  return Math.max(0, Math.ceil(ms / 86_400_000));
}
