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
  subheading: "Explore the workspace for 15 days, with selected advanced features included for your first 5 days.",
  privilegeTitle: "YOUR FREE TRIAL",
  privilegeLead: "15 DAYS OF COMPLIMENTARY WORKSPACE ACCESS",
  welcomeTitle: "WELCOME TO ELITE CONNECTERE",
  welcomeBody: [
    "Welcome to Elite Connectere! Your 15-day free trial has started.",
    "We built this platform to make professional outreach more organised, efficient, intelligent, and less stressful.",
    "Whether you’re managing Gmail accounts, organising recipient lists, preparing campaigns, or building meaningful connections, Elite Connectere brings powerful outreach capabilities into one workspace.",
    "Explore the tools, create campaigns, and discover how Elite Connectere can support your everyday workflow.",
  ],
  giftTitle: "YOUR TRIAL BENEFITS",
  giftIntro:
    "Your free trial lasts 15 days from your original account registration date. You can use the complimentary workspace features throughout the trial, including up to 25 Gmail connections and campaign tools. Rex AI and Background Worker are included only during your first 5 days. During those first five days, Background Worker supports up to 3,000 recipient emails per rolling 24 hours. From day 6 through day 15, Rex AI and trial-included Background Worker access are no longer available unless your subscription includes them. Night Mode and interface ambience/customisation remain subscription features.",
  giftItems: [
    {
      icon: "🧠",
      title: "Rex AI — First 5 Days",
      body: "Use Rex to ask questions, organise your thinking, prepare campaigns, and get help with supported workspace tasks during your first five trial days. After day 5, a qualifying subscription is required.",
    },
    {
      icon: "📧",
      title: "Up to 25 Gmail Connections",
      body: "Connect and manage up to 25 Gmail accounts under your Elite Connectere login during your 15-day free trial.",
    },
    {
      icon: "⚙️",
      title: "Background Worker — First 5 Days",
      body: "Run campaigns in the cloud even when you close the app. Trial access includes up to 3,000 recipient emails per rolling 24 hours during your first five days. After day 5, a qualifying subscription or worker add-on is required.",
    },
  ],
  promiseTitle: "OUR PROMISE TO YOU",
  promiseBody: [
    "We believe powerful tools should come with clarity, transparency, and respect for the people using them.",
    "Your workspace should remain yours. Your information should remain under your control, and you should always understand the privileges available to your account.",
    "This free trial gives you time to explore Elite Connectere and decide which tools best support your work.",
  ],
  afterTitle: "WHAT HAPPENS AFTER YOUR 15 DAYS?",
  afterBody: [
    "Your free trial lasts 15 days from the date you registered your Elite Connectere account.",
    "Rex AI and trial-included Background Worker access end after the first 5 days. Other trial workspace access continues until the 15-day trial expires.",
    "When your 15 days expire, regular subscription requirements and applicable plan benefits take effect.",
    "If you subscribe, your access continues according to your selected plan and add-ons.",
    "Your existing workspace data remains intact. The end of the free trial does not delete your saved information.",
  ],
  closingTitle: "ENJOY YOUR FREE TRIAL",
  closingBody: [
    "Take your time, explore the workspace, discover its capabilities, and make the most of your 15-day free trial.",
    "We’re glad to have you with us.",
    "Welcome to Elite Connectere. Welcome to a better way of working.",
  ],
  signOff: "— The Bloodline 💯",
  notes: [
    "Enjoy complimentary non-admin workspace access for 15 days from registration, including up to 25 Gmail connections.",
    "Rex AI and trial-included Background Worker access are available only for the first 5 days. Background Worker has a 3,000-recipient rolling 24-hour limit during that period.",
    "Night Mode and interface ambience/customisation remain subscription features. Your workspace data remains intact after the free trial expires.",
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
