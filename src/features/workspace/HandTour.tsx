import { useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";

type TourStep = {
  id: string;
  target: string;
  title: string;
  body: string;
  modes?: Array<"standard" | "elite" | "group" | "both">;
  open?: string;
  when?: "gmail-connected" | "gmail-not-connected";
  advanceOnClick?: boolean;
  advanceOnChange?: boolean;
  advanceOnContextMenu?: boolean;
  skipIfMissing?: boolean;
};
type TourSection = "workspace" | "menu" | "settings" | "hidden";

function sectionForStep(step: TourStep): Exclude<TourSection, "hidden"> {
  if (step.id.startsWith("settings-")) return "settings";
  if (step.id === "settings-entry" || step.id.startsWith("menu-") || step.id.startsWith("tools-")) return "menu";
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
  { id: "smart-fill", target: "smartfill", title: "2. Smart Fill", body: "Smart Fill loads your most recently saved recipient list into the editor. It does not create new addresses; review the loaded list before validating. If you have no saved list, the editor switches to manual entry." },
  { id: "message", target: "templates", title: "3. Prepare your message", body: "Write your subject and message body here. Check the content carefully before sending. Personalisation fields work only when the matching recipient information is available." },
  { id: "validate", target: "validate", title: "4. Validate your list", body: "Validate & Clean List checks the recipient list before a campaign. Review invalid, duplicate or risky addresses before continuing." },
  { id: "pace", target: "pace", title: "5. Set your sending pace", body: "Choose the delay between messages. The available pace and sending rules depend on your selected mode and account limits.", modes: ["elite", "group", "both"] },
  { id: "profiles", target: "gmail-selector", title: "Open your Gmail profiles", body: "Tap the current Gmail account row or its chevron to expand the list of connected accounts. You can switch the active sending profile from this list.", modes: ["elite", "group", "both"], when: "gmail-connected" },
  { id: "gmail-add", target: "gmail-add", title: "Connect another Gmail account", body: "After expanding your Gmail profile list, use Connect Gmail profile to add another authorised sending account. Each account has its own daily sending target.", modes: ["elite", "group", "both"], when: "gmail-connected" },
  { id: "gmail-target", target: "gmail-target", title: "Set your Gmail daily sending target", body: "Each connected Gmail profile has a daily target. Long-press the displayed target beside that profile to edit it where your plan allows. The available maximum depends on your plan; if the control is locked, the app will show the eligible upgrade. Changing the target does not increase Gmail's own sending limits.", modes: ["elite", "group", "both"], when: "gmail-connected" },
  { id: "connect", target: "connect", title: "Connect your Gmail account", body: "Tap Connect Gmail profile, choose the correct Google account, and approve the permissions requested by Google. Return here and check that the profile appears.", modes: ["elite", "group", "both"], when: "gmail-not-connected" },
  { id: "execute", target: "execute", title: "7. Start a campaign", body: "Execute Campaign begins a real campaign after the required checks and confirmations. Review the recipient count, message and sending profile carefully. Use Next to continue the tour without starting a campaign.", modes: ["elite", "group", "both"], advanceOnClick: false },
  { id: "progress", target: "progress", title: "8. Monitor campaign progress", body: "Follow sent, pending and campaign status here. Pause or resume when the controls allow it; do not restart a campaign just because progress is taking time.", modes: ["elite", "group", "both"] },
  { id: "menu", target: "menu", title: "Workspace menu", body: "The menu contains your workspace tools, Settings, subscription and account options. Continue and the tour will open it for you.", open: "root" },
  { id: "menu-quarantine", target: "menu-quarantine", title: "Recipient Quarantine", body: "Review excluded, risky or invalid leads here. Quarantined recipients are kept separate from the active sending list." },
  { id: "menu-activity", target: "menu-activity", title: "Activity History", body: "Review recorded workspace events. Clearing this activity feed is separate from deleting campaign records." },
  { id: "menu-planner", target: "menu-planner", title: "Planner & Notes", body: "Keep campaign notes and plans here so you can organise your outreach work." },
  { id: "chat-profile-name", target: "chat-profile-name", title: "Choose your chat display name", body: "Enter the name other members will see. Your email address is not shown. Finish typing, then move to the next field.", advanceOnClick: false, advanceOnChange: true, skipIfMissing: true },
  { id: "chat-profile-username", target: "chat-profile-username", title: "Choose your unique username", body: "Enter a username other members can search for. Check the spelling before continuing.", advanceOnClick: false, advanceOnChange: true, skipIfMissing: true },
  { id: "chat-profile-save", target: "chat-profile-save", title: "Save your chat profile", body: "Continue saves your display name and username so other eligible members can find you.", skipIfMissing: true },
  { id: "tools-menu", target: "menu", title: "Open the workspace menu", body: "The workspace menu contains supporting tools as well as Settings. Open it to explore Quarantine, Activity History and Planner." },
  { id: "tools-quarantine", target: "menu-quarantine", title: "Recipient Quarantine", body: "Quarantine keeps excluded or risky addresses separate from your active recipient list. Open it to review the leads and understand why they were excluded." },
  { id: "tools-quarantine-overview", target: "tools-quarantine-overview", title: "Why leads are quarantined", body: "Elite Engine preserves unverified or excluded addresses here to protect your Google account reputation from hard bounces. They are not silently thrown away." },
  { id: "tools-quarantine-copy", target: "tools-quarantine-copy", title: "Copy quarantined addresses", body: "Copy Emails places the saved addresses on your clipboard so you can review or use them elsewhere." },
  { id: "tools-quarantine-export", target: "tools-quarantine-export", title: "Export the quarantine", body: "Export CSV downloads the quarantined leads with their status and exclusion reason. It does not change the vault.", advanceOnClick: false },
  { id: "tools-quarantine-load", target: "tools-quarantine-load", title: "Load leads into Standard Mode", body: "This moves the quarantined addresses into the Standard Mode workspace for manual review and sending through your mail app. It changes the current workspace recipient list, so use Next during the tour unless you intend to load them.", advanceOnClick: false },
  { id: "tools-quarantine-list", target: "tools-quarantine-list", title: "Review each lead", body: "Each row shows the address and the reason or status that caused it to be excluded. Review these details before using an address again.", advanceOnClick: false },
  { id: "tools-quarantine-close", target: "tools-quarantine-close", title: "Return to the menu", body: "Close the vault to return to the workspace menu and explore the next tool." },
  { id: "tools-menu-after-quarantine", target: "menu", title: "Reopen the workspace menu", body: "The Quarantine Vault closes over the workspace. Reopen the menu to continue to Activity History and Planner." },
  { id: "tools-activity", target: "menu-activity", title: "Activity History", body: "Activity History brings campaign execution records and workspace events together. Open it to inspect what happened and filter the records." },
  { id: "tools-activity-overview", target: "tools-activity-overview", title: "Activity overview", body: "The overview summarises successful sends, skipped and failed recipients, campaign executions and recorded workspace events." },
  { id: "tools-activity-campaigns", target: "tools-activity-campaigns", title: "Campaign tracking", body: "Choose Campaign tracking to inspect recent executions, their statuses and recipient outcomes such as sent, skipped or failed." },
  { id: "tools-activity-activity", target: "tools-activity-activity", title: "Workspace activity", body: "Choose Workspace activity to review recorded events. This feed is separate from detailed campaign recipient records." },
  { id: "tools-activity-back", target: "settings-subpage-back", title: "Return to the menu", body: "Use Back to leave the Activity Centre and return to the workspace menu." },
  { id: "tools-planner", target: "menu-planner", title: "Planner & Notes", body: "Planner lets you keep up to five working notes inside the app. Open it to create, update and manage your notes." },
  { id: "tools-planner-create", target: "tools-planner-create", title: "Create a note", body: "Use this section to create a new note or edit the note you selected. The app keeps up to five notes." },
  { id: "tools-planner-title", target: "tools-planner-title", title: "Give your note a title", body: "Enter a short title so you can identify this note later." },
  { id: "tools-planner-body", target: "tools-planner-body", title: "Write the note", body: "Add the details, reminders or plan you want to keep. The note stays in your workspace until you update or delete it." },
  { id: "tools-planner-save", target: "tools-planner-save", title: "Save the note", body: "This creates or updates a real saved note. Use Next to continue the tour without saving a sample note.", advanceOnClick: false },
  { id: "tools-planner-list", target: "tools-planner-list", title: "Manage saved notes", body: "Your saved notes appear here. Use Edit to load a note into the editor or Delete to remove it. Use Next to continue without changing your notes.", advanceOnClick: false },
  { id: "tools-planner-back", target: "settings-subpage-back", title: "Return to the menu", body: "Use Back to return to the workspace menu." },
  { id: "chat-search", target: "chat-search", title: "Find another member", body: "Search by a member's display name or username. Type at least two characters; results only include members eligible for Private Chat.", advanceOnClick: false, advanceOnChange: true },
  { id: "chat-connect-member", target: "chat-connect-member", title: "Send a connection request", body: "Choose Connect to send a request. You can cancel outgoing requests, and you cannot message someone until a connection is accepted. Use Next to continue without sending a real request.", advanceOnClick: false },
  { id: "chat-accept-request", target: "chat-accept-request", title: "Review connection requests", body: "Accept a request to create a private connection, or decline it if you do not want to connect. Use Next to continue without accepting or declining a real request.", advanceOnClick: false },
  { id: "chat-open-conversation", target: "chat-open-conversation", title: "Open a conversation", body: "Choose a conversation to open its message history. Unread indicators show conversations with new messages." },
  { id: "chat-message-input", target: "chat-message-input", title: "Write a private message", body: "Type your message here. Enter-to-send follows your Chat Settings; on phones, use the Send button. Finish typing and leave the field to continue.", advanceOnClick: false, advanceOnChange: true },
  { id: "chat-image-attach", target: "chat-image-attach", title: "Attach an image", body: "Choose an image to preview it before sending. You can add an optional caption; images must meet the app's file type and size limits." },
  { id: "chat-send-message", target: "chat-send-message", title: "Send or save your edit", body: "This sends a real private message or saves an edit to your own eligible text message. Use Next to continue the tour without sending or changing a message.", advanceOnClick: false },
  { id: "chat-message-bubble", target: "chat-message-bubble", title: "Open message options", body: "Press and hold this message (or right-click on desktop) to open its actions. A normal tap does not open the menu.", advanceOnClick: false, advanceOnContextMenu: true },
  { id: "chat-message-actions", target: "chat-message-actions", title: "Message action menu", body: "This menu contains actions for the selected message. Review the options below; you do not need to select one during the tour.", advanceOnClick: false },
  { id: "chat-reply-action", target: "chat-reply-action", title: "Reply to a message", body: "Reply quotes the selected message in your composer so your response has context. Use Next to continue without opening the reply composer.", advanceOnClick: false },
  { id: "chat-edit-action", target: "chat-edit-action", title: "Edit your own message", body: "Edit is available for your own eligible text messages within the edit window. Use Next to continue without changing a message.", advanceOnClick: false },
  { id: "chat-delete-action", target: "chat-delete-action", title: "Delete a message", body: "Delete opens the available removal choices. Depending on permissions, you may remove it for yourself or for everyone. This is a real action, so use Next to continue without deleting anything.", advanceOnClick: false },
  { id: "settings-protection", target: "settings-protection", title: "Duplicate-Send Protection", body: "This setting protects recipients from receiving the same recipient, subject and message again, including when sending rotates between Gmail profiles. Open it to see how the protection works." },
  { id: "settings-protection-details", target: "settings-protection-details", title: "How duplicate protection works", body: "The unique send record is shared across the campaign and Gmail rotation. Revalidating does not reset completed sends; the campaign resumes with pending recipients." },
  { id: "settings-protection-back", target: "settings-subpage-back", title: "Return to Settings", body: "Tap Back to return to the Settings list and continue learning about the next setting." },
  { id: "settings-worker", target: "settings-worker", title: "Background Worker", body: "The optional worker continues an eligible campaign when you leave the app. Open this setting to check the worker connection, campaign status and enable switch." },
  { id: "settings-worker-explanation", target: "settings-worker-explanation", title: "When the worker is running", body: "Once a campaign is handed to the worker, it can continue while your browser or phone is offline. You can return to check sent and remaining counts, pause, continue or stop the campaign." },
  { id: "settings-worker-control", target: "settings-worker-control", title: "Enable or purchase the worker", body: "If your add-on is active, this switch turns background sending on or off. If it is not included in your current plan, this button takes you to the add-on purchase options instead. Use Next to continue without changing the worker setting.", advanceOnClick: false },
  { id: "settings-worker-back", target: "settings-subpage-back", title: "Return to Settings", body: "Tap Back to return to the Settings list. You can revisit the worker status whenever you need." },
  { id: "settings-lists", target: "settings-lists", title: "Saved Recipient Lists", body: "The app keeps your most recent validated recipient sets here. Open this section to see a saved list and load it back into the workspace." },
  { id: "settings-lists-content", target: "settings-lists-content", title: "Load a saved list", body: "Choose a saved set to put those addresses back into the recipient editor. Loading a list replaces the current unsent recipient draft, so review it before validating. Use Next to continue without loading a list.", advanceOnClick: false },
  { id: "settings-lists-back", target: "settings-subpage-back", title: "Return to Settings", body: "Tap Back to return to Settings after reviewing your saved recipient lists." },
  { id: "settings-notifications", target: "settings-notifications", title: "Notifications & Sounds", body: "Control which app events can notify you, and configure phone alerts and sounds. Open the section to review the available notification controls." },
  { id: "settings-notifications-phone", target: "settings-notifications-phone", title: "Enable phone alerts", body: "Use Enable to request notification permission. If iOS or your browser asks, allow notifications and also keep them enabled in your device settings." },
  { id: "settings-notifications-options", target: "settings-notifications-options", title: "Choose notification events", body: "These switches control which workspace events can alert you. Turning one off only silences that event; it does not stop the underlying campaign or feature." },
  { id: "settings-notifications-back", target: "settings-subpage-back", title: "Return to Settings", body: "Tap Back to return to the Settings list." },
  { id: "settings-rex", target: "settings-rex", title: "Rex Studio", body: "Rex Studio contains Rex's device-local preferences and saved conversation memory. Open it to manage automation and memory settings." },
  { id: "settings-rex-automation", target: "settings-rex-automation", title: "Open Rex Automation settings", body: "This card opens the separate Automation page. It controls whether Rex can independently complete supported routine tasks; sending campaigns and private messages still require your approval." },
  { id: "settings-rex-automation-switch", target: "settings-rex-automation-switch", title: "Control Rex automation", body: "This switch changes whether Rex can complete supported routine tasks independently. You still approve email campaign sends and Private Chat messages. Use Next to continue without changing the setting.", advanceOnClick: false },
  { id: "settings-rex-memory", target: "settings-rex-memory", title: "Rex memory and conversations", body: "This section stores Rex conversation history and memory on this device. You can review individual conversations or clear local Rex memory without deleting your campaigns or account." },
  { id: "settings-rex-back", target: "settings-subpage-back", title: "Return to Settings", body: "Tap Settings at the top of Rex Studio to return to the main Settings list." },
  { id: "settings-chat", target: "settings-chat", title: "Chat Settings", body: "These are preferences for Private Chat, not the chat feature itself. Open them to manage your chat identity, notifications, sounds and message behaviour." },
  { id: "settings-chat-profile", target: "settings-chat-profile", title: "Set your chat identity", body: "Your display name and username identify you to other Private Chat members. Save changes after editing; your username must follow the displayed format." },
  { id: "settings-chat-notifications", target: "settings-chat-notifications", title: "Private Chat notifications", body: "Choose whether new messages, connection requests, accepted requests and chat sounds should alert you." },
  { id: "settings-chat-messages", target: "settings-chat-messages", title: "Message behaviour", body: "Enter to send controls keyboard sending; Shift+Enter still adds a new line. Tappable links controls whether links in messages open when selected." },
  { id: "settings-chat-history", target: "settings-chat-history", title: "Clear Private Chat history", body: "This hides your message history from your account while keeping your connections and the other participant's own copy. It is not the same as erasing your full account." },
  { id: "settings-chat-back", target: "settings-subpage-back", title: "Return to Settings", body: "Tap Back at the top of Chat Settings to return to the main Settings list." },
  { id: "settings-hotspot", target: "settings-hotspot", title: "Hotspot sharing", body: "Hotspot is part of Settings. It lets an eligible subscription owner share allocated Gmail access with another registered account. Each person keeps their own login, campaigns and private data." },
  { id: "settings-hotspot-invite", target: "settings-hotspot-invite", title: "Invite a registered member", body: "Enter the member's verified Gmail address. The app checks that the person has an active Elite Connectere account before allowing an invitation." },
  { id: "settings-hotspot-allocation", target: "settings-hotspot-allocation", title: "Set their Gmail allowance", body: "Choose the maximum number of Gmail profiles this member may connect. These slots are reserved from your plan's shared Gmail allocation." },
  { id: "settings-hotspot-share", target: "settings-hotspot-share", title: "Share Hotspot access", body: "This sends an invitation to the registered Gmail address. Do not press it during the tour unless you genuinely intend to invite that person. Use Next to continue.", advanceOnClick: false },
  { id: "settings-hotspot-members", target: "settings-hotspot-members", title: "Manage shared access", body: "Review each member's status and Gmail allocation. You can edit their limit, copy a pending invitation link, or remove their access. A member can disconnect their own shared Hotspot. Use Next to continue without changing anyone's access.", advanceOnClick: false },
  { id: "settings-hotspot-back", target: "settings-subpage-back", title: "Close Hotspot", body: "Tap Close to return to Settings. Hotspot remains part of Settings; it is not a separate top-level tour category." },
  { id: "settings-range", target: "settings-range", title: "Campaign Range Size", body: "This setting controls the default recipient-count limit for campaigns and the limit for the current campaign. It is different from the start/end positions selected in the workspace." },
  { id: "settings-range-default", target: "settings-range-default", title: "Set the default range", body: "New campaigns start with this recipient-count limit. Change it to set the default for future campaigns." },
  { id: "settings-range-current", target: "settings-range-current", title: "Set the current campaign range", body: "This changes the limit for the campaign you are preparing now. Use the default button if you want to restore the saved default." },
  { id: "settings-range-back", target: "settings-subpage-back", title: "Return to Settings", body: "Tap Back to return to the Settings list." },
  { id: "settings-support", target: "settings-support", title: "Support & Appeals", body: "Use this area to submit an appeal, complaint or problem report and review previous submissions. Open it to see the form." },
  { id: "settings-support-type", target: "settings-support-type", title: "Choose the request type", body: "Select Appeal, Complaint or Report a problem so the support team knows how to route your message." },
  { id: "settings-support-message", target: "settings-support-message", title: "Explain what happened", body: "Describe the issue clearly and include the details needed to review it. Do not include your password or other secret sign-in information." },
  { id: "settings-support-submit", target: "settings-support-submit", title: "Send your request", body: "This submits a real request to the Elite Connectere team. Do not press it during the tour unless your message is ready to send. Use Next to continue.", advanceOnClick: false },
  { id: "settings-support-back", target: "settings-subpage-back", title: "Close Support & Appeals", body: "Tap Close to return to Settings after reviewing the support form." },
  { id: "settings-controls", target: "settings-controls", title: "Feature Controls", body: "This page controls which optional workspace tools are available, such as Smart Fill, Tracker, Planner, Activity Recording, sending modes and Ambient Effects." },
  { id: "settings-controls-list", target: "settings-controls-list", title: "Choose a workspace tool", body: "Open a tool to manage its own settings or saved information. These controls change feature availability; they do not send campaigns by themselves." },
  { id: "settings-appearance", target: "settings-appearance", title: "Appearance Studio", body: "Customise the workspace's colours, typography, spacing, shape and visual density. Open the studio to see the actual controls and live preview." },
  { id: "settings-appearance-presets", target: "settings-appearance-presets", title: "Apply an appearance preset", body: "Presets apply a group of visual choices at once. You can still adjust individual colours, fonts and layout afterwards." },
  { id: "settings-appearance-colours", target: "settings-appearance-colours", title: "Customise colours", body: "Choose which interface colour to edit, then use the colour wheel, sliders or preset swatches. The Default button restores the selected colour." },
  { id: "settings-appearance-layout", target: "settings-appearance-layout", title: "Adjust layout and spacing", body: "Typography controls text appearance; the layout section adjusts corner roundness, shadows and spacing. The live preview shows how your choices affect the interface." },
  { id: "settings-appearance-back", target: "settings-subpage-back", title: "Return to Settings", body: "Tap Back to Workspace to close Appearance Studio and return to Settings." },
  { id: "settings-subscription", target: "settings-subscription", title: "Subscription", body: "Review your current plan, its status and end date, then open plan management to compare upgrades and optional add-ons." },
  { id: "settings-subscription-current", target: "settings-subscription-current", title: "Review your current plan", body: "This section shows your active plan, status and renewal or expiry information. Background Worker is listed separately when applicable." },
  { id: "settings-subscription-manage", target: "settings-subscription-manage", title: "Manage plans and add-ons", body: "This opens the plan and add-on selection flow. No purchase is made just by opening it. Use Next to continue the tour without starting a plan change.", advanceOnClick: false },
  { id: "settings-subscription-back", target: "settings-subpage-back", title: "Return to Settings", body: "Tap the back control to return to the Settings list." },
  { id: "settings-export", target: "settings-export", title: "Export Campaign Data", body: "This action downloads the campaign log data available to your account. It does not delete or modify your campaigns." },
  { id: "settings-account", target: "settings-account", title: "Account Management", body: "Open this area to manage your account details and password security. Account deletion is a separate, deliberate process with its own warning." },
  { id: "settings-account-details", target: "settings-account-details", title: "Review account details", body: "Use the account panel to review your account information and update supported security details. Check carefully before making account-level changes. Use Finish when you are done reviewing this section.", advanceOnClick: false },
  { id: "settings-ambient", target: "settings-ambient", title: "Ambient Effects", body: "Ambient Effects controls the optional animated edge lighting around the workspace. Open it to choose the effect, colour palette, speed and intensity." },
  { id: "settings-ambient-controls", target: "settings-ambient-controls", title: "Turn Ambient Effects on or off", body: "This switch controls whether the edge light is active. It is separate from choosing the animation and colours." },
  { id: "settings-ambient-animation", target: "settings-ambient-animation", title: "Choose the animation", body: "Select the motion style you prefer. Each option previews a different animated effect." },
  { id: "settings-ambient-colours", target: "settings-ambient-colours", title: "Choose the colour palette", body: "Select a palette or choose a custom colour. Colour selection does not change the animation type." },
  { id: "settings-ambient-speed", target: "settings-ambient-speed", title: "Adjust animation speed", body: "Choose Slow, Medium or Fast to control how quickly the edge animation moves." },
  { id: "settings-ambient-intensity", target: "settings-ambient-intensity", title: "Adjust edge coverage", body: "Use the slider to set how subtle or strong the edge light appears." },
  { id: "settings-ambient-back", target: "settings-subpage-back", title: "Return to Settings", body: "Tap Back to return to Settings when you have finished reviewing Ambient Effects." },
  { id: "settings-controls-tool", target: "settings-controls-tool", title: "Inside a Feature Studio", body: "Each selected tool opens its own workspace for managing saved information or preferences. Use Back to return to Feature Controls; use Next to continue the tour without changing anything.", advanceOnClick: false },
  { id: "settings-controls-back", target: "settings-subpage-back", title: "Return to Settings", body: "Tap Back to return from the Feature Studio and continue through Settings." },
  { id: "settings-guided-tour", target: "settings-guided-tour", title: "Control this Guided Tour", body: "This switch turns the tour ON or OFF. Turn it OFF to stop the walkthrough; turn it ON later to choose a category and replay it. The tour also turns itself off after five minutes without activity.", advanceOnClick: false },
  { id: "settings-history", target: "settings-history", title: "Clear Activity History", body: "This clears the recorded activity feed only. It does not delete campaign records, sent messages or saved recipient lists. You can use Next to continue without clearing anything.", advanceOnClick: false },
  { id: "settings-erase", target: "settings-erase", title: "Erase Data", body: "This is a consequential data-erasure action. Read its warning carefully; it is separate from clearing activity history and should only be used when you intend to erase account data. Use Next to continue without opening it.", advanceOnClick: false },

];


type TourCategoryId = "workspace" | "gmail" | "tools" | "settings" | "chat";
const TOUR_CATEGORIES: Array<{id: TourCategoryId; title: string; description: string; ids: string[]; page: "workspace" | "root" | "settings" | "private-chat" | "gmail"; mode?: "elite"}> = [
  { id: "workspace", title: "Workspace", description: "Learn the main workspace, sending modes, recipients, messages and campaign controls.", ids: ["workspace-intro","standard-mode","elite-mode","group-mode","recipients","smart-fill","message","validate","pace","execute","progress"], page: "workspace" },
  { id: "gmail", title: "Gmail & Connections", description: "Learn how to connect Gmail, manage profiles and set daily sending targets.", ids: ["profiles","gmail-add","gmail-target","connect"], page: "gmail", mode: "elite" },
  { id: "tools", title: "Workspace Tools", description: "Learn how to review quarantined leads, inspect activity records and manage Planner notes.", ids: ["tools-menu","tools-quarantine","tools-quarantine-overview","tools-quarantine-copy","tools-quarantine-export","tools-quarantine-load","tools-quarantine-list","tools-quarantine-close","tools-menu-after-quarantine","tools-activity","tools-activity-overview","tools-activity-campaigns","tools-activity-activity","tools-activity-back","tools-planner","tools-planner-create","tools-planner-title","tools-planner-body","tools-planner-save","tools-planner-list","tools-planner-back"], page: "workspace" },
  { id: "settings", title: "Settings", description: "Learn what each setting does, use its real controls, and return to Settings between sections.", ids: ["settings-protection","settings-protection-details","settings-protection-back","settings-worker","settings-worker-explanation","settings-worker-control","settings-worker-back","settings-lists","settings-lists-content","settings-lists-back","settings-notifications","settings-notifications-phone","settings-notifications-options","settings-notifications-back","settings-ambient","settings-ambient-controls","settings-ambient-animation","settings-ambient-colours","settings-ambient-speed","settings-ambient-intensity","settings-ambient-back","settings-rex","settings-rex-automation","settings-rex-automation-switch","settings-rex-memory","settings-rex-back","settings-chat","settings-chat-profile","settings-chat-notifications","settings-chat-messages","settings-chat-history","settings-chat-back","settings-hotspot","settings-hotspot-invite","settings-hotspot-allocation","settings-hotspot-share","settings-hotspot-members","settings-hotspot-back","settings-range","settings-range-default","settings-range-current","settings-range-back","settings-support","settings-support-type","settings-support-message","settings-support-submit","settings-support-back","settings-controls","settings-controls-list","settings-controls-tool","settings-controls-back","settings-appearance","settings-appearance-presets","settings-appearance-colours","settings-appearance-layout","settings-appearance-back","settings-subscription","settings-subscription-current","settings-subscription-manage","settings-subscription-back","settings-export","settings-history","settings-erase","settings-guided-tour","settings-account","settings-account-details"], page: "settings" },
  { id: "chat", title: "Private Chat", description: "Learn to find members, connect, open conversations, send messages, attach images and manage messages.", ids: ["chat-profile-name","chat-profile-username","chat-profile-save","chat-search","chat-connect-member","chat-accept-request","chat-open-conversation","chat-message-input","chat-image-attach","chat-send-message","chat-message-bubble","chat-message-actions","chat-reply-action","chat-edit-action","chat-delete-action"], page: "private-chat" },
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

function getTourTarget(target: string): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const elements = document.querySelectorAll<HTMLElement>(`[data-tour="${CSS.escape(target)}"]`);
  for (const el of elements) {
    const style = window.getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    if (style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0) return el;
  }
  return null;
}

function getRect(target: string): DOMRect | null {
  return getTourTarget(target)?.getBoundingClientRect() ?? null;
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
  const [selectedCategory, setSelectedCategory] = useState<TourCategoryId | null>("workspace");
  const [progress, setProgress] = useState<Record<Exclude<TourSection, "hidden">, number>>({ workspace: 0, menu: 0, settings: 0 });
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [rectStepId, setRectStepId] = useState<string | null>(null);
  const autoAdvancePending = useRef(false);
  const activeSection: TourSection = selectedCategory === "settings" ? "settings" : selectedCategory === "tools" ? "menu" : section;
  const index = activeSection === "hidden" ? 0 : progress[activeSection];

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
  const available = useMemo(() => {
    const category = TOUR_CATEGORIES.find(item => item.id === selectedCategory);
    const orderedSteps = category
      ? category.ids.map(id => ELITE_TIPS.find(step => step.id === id)).filter((step): step is TourStep => Boolean(step))
      : ELITE_TIPS;
    return orderedSteps.filter(step =>
      activeSection !== "hidden" &&
      sectionForStep(step) === activeSection &&
      (!step.when || (step.when === "gmail-connected" ? gmailConnected : !gmailConnected))
    );
  }, [activeSection, gmailConnected, selectedCategory]);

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
    if (!active || off || activeSection === "hidden" || !current) return;
    const targetSelector = `[data-tour="${CSS.escape(current.target)}"]`;
    const advance = (force = false) => {
      if ((!force && current.advanceOnClick === false) || autoAdvancePending.current) return;
      autoAdvancePending.current = true;
      window.setTimeout(() => {
        setProgress(previous => {
          if (previous[activeSection] !== index) return previous;
          if (index >= available.length - 1) {
            localStorage.setItem(OFF_KEY, "1");
            setOff(true);
            window.dispatchEvent(new Event("ec:tour-off"));
            return previous;
          }
          return { ...previous, [activeSection]: previous[activeSection] + 1 };
        });
        autoAdvancePending.current = false;
      }, 0);
    };
    const onTargetClick = (event: MouseEvent) => {
      const clicked = event.target;
      if (!(clicked instanceof Element) || !clicked.closest(targetSelector)) return;
      advance();
    };
    const onTargetChange = (event: Event) => {
      const changed = event.target;
      if (current.advanceOnChange && changed instanceof Element && changed.closest(targetSelector)) advance(true);
    };
    const onTargetContextMenu = (event: MouseEvent) => {
      const clicked = event.target;
      if (!(clicked instanceof Element) || !clicked.closest(targetSelector)) return;
      if (current.advanceOnContextMenu) advance(true);
      else advance();
    };
    const onChatMessageMenuOpen = () => {
      if (current.target === "chat-message-bubble") advance(true);
    };
    document.addEventListener("click", onTargetClick, true);
    document.addEventListener("change", onTargetChange, true);
    document.addEventListener("contextmenu", onTargetContextMenu, true);
    window.addEventListener("ec:chat-message-menu-open", onChatMessageMenuOpen);
    return () => {
      document.removeEventListener("click", onTargetClick, true);
      document.removeEventListener("change", onTargetChange, true);
      document.removeEventListener("contextmenu", onTargetContextMenu, true);
      window.removeEventListener("ec:chat-message-menu-open", onChatMessageMenuOpen);
    };
  }, [active, off, activeSection, current?.id, current?.target, index, available.length]);

  // Keep Next as an alternative for users who only want to read explanations.
  useEffect(() => {
    if (!active || off || activeSection === "hidden" || !current) { setRect(null); setRectStepId(null); return; }
    setRect(null);
    setRectStepId(null);
    let attempts = 0;
    let timer = 0;
    const locate = () => {
      const el = getTourTarget(current.target);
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
        const maxAttempts = current.skipIfMissing ? 1 : 12;
        if (locate() || attempts >= maxAttempts) {
          window.clearInterval(timer);
          if (attempts >= maxAttempts && !forced) {
            setProgress(previous => ({ ...previous, [activeSection]: previous[activeSection] + 1 }));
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
  }, [active, off, activeSection, current?.id, forced, available.length]);

  if (!active || off) return null;
  if (pickerOpen) return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/45 p-4">
      <div role="dialog" aria-modal="true" aria-label="Choose a Guided Tour category" className="max-h-[82vh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-white p-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-wider text-brand">Guided Tour</p><h2 className="mt-1 text-lg font-bold text-ink">What would you like to explore?</h2><p className="mt-1 text-xs text-ink-soft">Choose one category. Only explanations from that area will appear.</p></div><button type="button" aria-label="Close" onClick={() => setPickerOpen(false)} className="rounded-full border border-line px-3 py-1 text-sm">×</button></div>
        <div className="mt-4 grid gap-2">{TOUR_CATEGORIES.map(category => <button key={category.id} type="button" onClick={() => { setSelectedCategory(category.id); setProgress(previous => ({...previous, workspace: 0, menu: 0, settings: 0})); setPickerOpen(false); if (category.mode) window.dispatchEvent(new CustomEvent("ec:tour-mode", {detail: category.mode})); window.dispatchEvent(new CustomEvent("ec:tour-open", {detail: category.page})); }} className="rounded-xl border border-line p-3 text-left transition hover:border-brand hover:bg-soft"><span className="block text-sm font-bold text-ink">{category.title}</span><span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">{category.description}</span></button>)}</div>
      </div>
    </div>
  );
  if (activeSection === "hidden" || !current || !rect || rectStepId !== current.id) return null;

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
    setProgress(previous => ({ ...previous, [activeSection]: previous[activeSection] + 1 }));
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
        <div aria-hidden className="pointer-events-none fixed z-[66] animate-bounce text-3xl leading-none" style={{ left: Math.min(window.innerWidth - 42, Math.max(8, rect.left + rect.width / 2 - 14)), top: rect.bottom + 42 < window.innerHeight ? rect.bottom + 2 : Math.max(4, rect.top - 34) }}>{rect.bottom + 42 < window.innerHeight ? "👆" : "👇"}</div>
      </>}
      <div data-ec-guided-tour="true" role="dialog" aria-modal="false" aria-label={current.title} className="fixed left-1/2 z-[75] w-[min(350px,calc(100vw-24px))] -translate-x-1/2 rounded-2xl border border-line bg-white p-4 shadow-[0_18px_50px_rgba(15,23,42,0.24)]" style={{ top }}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-brand">Elite Connectere · Guided Tour</span>
          <span className="text-[10px] font-semibold text-ink-soft">{index + 1} / {available.length}</span>
        </div>
        <h2 className="mt-2 text-[15px] font-bold text-ink">{current.title}</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-soft">{current.body}</p>
        <p className="mt-2 text-[11px] font-semibold text-brand">{current.advanceOnChange ? "Finish this field, then tap outside it to continue." : current.advanceOnClick === false ? (current.advanceOnContextMenu ? "Press and hold the highlighted message to continue, or use Next." : "Use Next to continue without activating this control.") : "Tap the highlighted item to continue, or use Next."}</p>
        {!rect && <p className="mt-2 text-[11px] text-ink-soft">Preparing this part of the workspace…</p>}
        <div className="mt-4 flex items-center justify-between gap-3">
          <button type="button" onClick={skip} className="rounded-full border border-line px-4 py-2 text-[12px] font-semibold text-ink">Skip Tour</button>
          <button type="button" onClick={next} className="rounded-full bg-brand px-5 py-2 text-[12px] font-bold text-white">{index >= available.length - 1 ? "Finish" : "Next"}</button>
        </div>
      </div>
    </>
  );
}
