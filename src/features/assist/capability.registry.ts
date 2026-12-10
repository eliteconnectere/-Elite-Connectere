/**
 * Rex capability registry.
 *
 * This is the discoverable contract between product features and Rex. A feature
 * is only advertised here when its real tool/handler path exists. Adding a new
 * UI screen alone does not grant Rex permission to operate it: register the
 * supported read/action tools, owner scope, entitlement and approval boundary.
 */
export type RexCapability = {
  id: string;
  label: string;
  description: string;
  readTools: string[];
  actionTools: string[];
  clientHandlers: string[];
  access: "owner" | "owner-plus-entitlement";
  approval: "none" | "exact-one-use";
  notes?: string;
};

export const REX_CAPABILITIES: readonly RexCapability[] = [
  {
    id: "campaigns",
    label: "Campaign workspace",
    description: "Inspect the active campaign, recipients, drafts, sending capacity, progress and activity; write campaign content, validate recipients, prepare a preview, and pause, resume or stop the active campaign.",
    readTools: ["read_active_workspace", "read_workspace_data"],
    actionTools: ["write_campaign_content", "validate_recipients", "prepare_campaign", "control_campaign"],
    clientHandlers: ["REX_ACTIVE_WORKSPACE_READ_NOW", "REX_WORKSPACE_READ_NOW", "REX_TEMPLATE_WRITE_NOW", "REX_VALIDATE_RECIPIENTS", "REX_PREPARE_CAMPAIGN", "REX_CONTROL_CAMPAIGN"],
    access: "owner",
    approval: "none",
    notes: "Campaign sending remains behind the exact in-app send approval; control_campaign only pauses, resumes or stops.",
  },
  {
    id: "scheduling",
    label: "Campaign scheduling",
    description: "Prepare a future schedule for the existing active campaign and its canonical workspace_campaigns/workspace_campaign_recipients records.",
    readTools: ["read_active_workspace"],
    actionTools: ["schedule_campaign"],
    clientHandlers: ["REX_CAMPAIGN_SCHEDULE_PREVIEW", "REX_CAMPAIGN_SCHEDULE_NEEDS_TIME"],
    access: "owner",
    approval: "exact-one-use",
    notes: "Rex prepares a preview only. The owner approves the exact schedule before it is saved. Scheduling does not send immediately.",
  },
  {
    id: "background-worker",
    label: "Background Worker",
    description: "Open the Background Worker control centre and turn the existing worker on or off through the same server-verified control used by the native interface.",
    readTools: ["navigate_to"],
    actionTools: ["navigate_to", "update_workspace_setting"],
    clientHandlers: ["REX_SETTING_UPDATE_NOW"],
    access: "owner-plus-entitlement",
    approval: "none",
    notes: "Use setting_key=backgroundWorker.enabled and value=true/false. The app handler calls setBackgroundWorkerEnabled, which enforces the actual paid-plan entitlement. Rex must report success only after that handler succeeds. The worker continues the same canonical campaign and recipient ledger; never create a parallel campaign or ledger.",
  },
  {
    id: "recipients-smart-fill",
    label: "Recipients and Smart Fill",
    description: "Validate recipients, import a staged list, and save, load, export or delete the owner's named Smart Fill lists.",
    readTools: ["read_active_workspace", "read_workspace_data"],
    actionTools: ["validate_recipients", "import_staged_recipients", "manage_smart_fill"],
    clientHandlers: ["REX_VALIDATE_RECIPIENTS", "REX_IMPORT_NOW", "REX_SMART_FILL_NOW"],
    access: "owner",
    approval: "none",
  },
  {
    id: "gmail-profiles",
    label: "Connected Gmail profiles",
    description: "Inspect owner-scoped Gmail profile metadata and usage, and navigate to the connected profile controls.",
    readTools: ["read_workspace_data", "navigate_to"],
    actionTools: ["navigate_to"],
    clientHandlers: [],
    access: "owner",
    approval: "none",
    notes: "This does not grant access to the full external Gmail inbox or permit sending outside the campaign handlers.",
  },
  {
    id: "settings",
    label: "Workspace settings",
    description: "Discover the registered editable settings catalog and update an allowlisted setting through the existing server-backed setting handler.",
    readTools: ["navigate_to"],
    actionTools: ["update_workspace_setting", "navigate_to"],
    clientHandlers: ["REX_SETTING_UPDATE_NOW"],
    access: "owner",
    approval: "none",
    notes: "Billing, OS permissions, destructive controls and Erase Data remain outside ordinary settings writes.",
  },
  {
    id: "planner-snippets",
    label: "Planner and Snippets",
    description: "Create Planner notes, plans and templates, and save reusable email snippets.",
    readTools: ["read_active_workspace"],
    actionTools: ["create_planner_item", "create_snippet"],
    clientHandlers: ["REX_PLANNER_CREATE_NOW", "REX_SNIPPET_CREATE_NOW"],
    access: "owner",
    approval: "none",
  },
  {
    id: "private-chat",
    label: "Private Chat",
    description: "Read only participant-authorised connected conversations and prepare a message for an exact contact.",
    readTools: ["read_private_chat"],
    actionTools: ["send_private_chat_message"],
    clientHandlers: ["REX_CHAT_READ_NOW", "REX_CHAT_APPROVAL"],
    access: "owner",
    approval: "exact-one-use",
    notes: "The exact recipient and message require one-use approval before sending.",
  },
  {
    id: "workspace-exports",
    label: "Workspace exports",
    description: "Export only the registered owner-scoped live workspace areas and persisted data domains.",
    readTools: ["read_active_workspace", "read_workspace_data"],
    actionTools: ["export_active_workspace", "export_workspace_data"],
    clientHandlers: ["REX_ACTIVE_WORKSPACE_EXPORT_NOW", "REX_WORKSPACE_EXPORT_NOW"],
    access: "owner",
    approval: "none",
  },
] as const;

function assertUniqueCapabilityIds(capabilities: readonly RexCapability[]): void {
  const ids = new Set<string>();
  for (const capability of capabilities) {
    if (!capability.id || ids.has(capability.id)) {
      throw new Error(`Invalid or duplicate Rex capability id: ${capability.id}`);
    }
    ids.add(capability.id);
    if (!capability.description.trim() || !capability.label.trim()) {
      throw new Error(`Rex capability ${capability.id} is missing its description or label.`);
    }
  }
}

assertUniqueCapabilityIds(REX_CAPABILITIES);

/** Inject the current, registered product capability surface into Rex's system context. */
export function buildRexCapabilityCatalog(): string {
  return [
    "REGISTERED PRODUCT CAPABILITIES",
    "This catalog is generated from the application capability registry. It describes real connected handlers, not every visible UI element.",
    "Use only the listed tools and handlers. If a feature is absent or an operation is not listed, explain that it is not currently connected rather than inventing an action.",
    "Every read is owner-scoped. Every action must pass its actual server/client handler checks; this catalog never grants permission by itself.",
    ...REX_CAPABILITIES.map((capability) => [
      `- ${capability.label} [${capability.id}]`,
      `  Purpose: ${capability.description}`,
      `  Read tools: ${capability.readTools.join(", ") || "none"}.`,
      `  Action tools: ${capability.actionTools.join(", ") || "none"}.`,
      `  Client result handlers: ${capability.clientHandlers.join(", ") || "none"}.`,
      `  Access: ${capability.access}; approval: ${capability.approval}.`,
      capability.notes ? `  Boundary: ${capability.notes}` : "",
    ].filter(Boolean).join("\n")),
  ].join("\n");
}
