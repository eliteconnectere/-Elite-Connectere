import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Users, UserPlus, Trash2, Pencil, Check, X, Loader2, Copy } from "lucide-react";
import {
  listMyTeamSeats,
  inviteTeamMember,
  checkHotspotInviteTarget,
  acceptTeamInvite,
  revokeTeamSeat,
  leaveTeamHotspot,
  updateAssistantSeat,
  type TeamSeatView,
} from "@/lib/team.functions";
import { normalizeGmailAddress, isValidGmailAddress } from "@/lib/gmail-email";

function fireConfetti() {
  if (typeof document === "undefined") return;
  const colors = ["#e11d48", "#2563eb", "#ffffff", "#fbbf24", "#22c55e"];
  const root = document.createElement("div");
  root.style.cssText =
    "position:fixed;inset:0;pointer-events:none;z-index:9999;overflow:hidden";
  document.body.appendChild(root);
  for (let i = 0; i < 80; i++) {
    const p = document.createElement("div");
    const left = Math.random() * 100;
    const delay = Math.random() * 0.4;
    const dur = 1.2 + Math.random() * 1.2;
    const size = 6 + Math.random() * 8;
    p.style.cssText = `position:absolute;top:-12px;left:${left}%;width:${size}px;height:${size * 0.6}px;
      background:${colors[i % colors.length]};opacity:0.95;border-radius:2px;
      animation:ec-confetti ${dur}s ease-out ${delay}s forwards`;
    root.appendChild(p);
  }
  if (!document.getElementById("ec-confetti-style")) {
    const style = document.createElement("style");
    style.id = "ec-confetti-style";
    style.textContent = `@keyframes ec-confetti{0%{transform:translateY(0) rotate(0);opacity:1}
      100%{transform:translateY(100vh) rotate(720deg);opacity:0}}`;
    document.head.appendChild(style);
  }
  window.setTimeout(() => root.remove(), 2800);
}

export function TeamPanel({ onClose }: { onClose?: () => void }) {
  const [loading, setLoading] = useState(true);
  const [canManage, setCanManage] = useState(false);
  const [seats, setSeats] = useState<TeamSeatView[]>([]);
  const [gmailPool, setGmailPool] = useState<{ planLimit: number; ownerConnected: number; ownerReservations: number; memberAllocated: number; reserved: number; remaining: number } | null>(null);
  const [sharingBlocked, setSharingBlocked] = useState(false);
  const [sharingBlockReason, setSharingBlockReason] = useState<string | null>(null);
  const [pendingInvite, setPendingInvite] = useState<{ member_email: string; created_at: string } | null>(null);
  const [membership, setMembership] = useState<{
    owner_user_id: string;
    status: string;
    member_email: string;
    max_gmail_profiles?: number;
  } | null>(null);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [inviteCheck, setInviteCheck] = useState<{ status: "idle" | "checking" | "registered" | "missing"; suggestion?: { email: string; name: string | null } }>({ status: "idle" });
  const [maxGmails, setMaxGmails] = useState(1);
  const [busy, setBusy] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingSeatId, setEditingSeatId] = useState<string | null>(null);
  const [editingCap, setEditingCap] = useState<number>(1);
  const [editingShareSnippets, setEditingShareSnippets] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listMyTeamSeats();
      setCanManage(res.canManage);
      setSeats(res.seats);
      setGmailPool(res.gmailPool ?? null);
      setSharingBlocked(Boolean(res.canManage && res.sharingBlocked));
      setSharingBlockReason(res.canManage ? (res.sharingBlockReason ?? null) : null);
      setPendingInvite(res.pendingInvite ?? null);
      setMembership(res.membership);
    } catch (e) {
      console.error(e);
      toast.error("Could not load hotspot access settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const validateInviteTarget = async (value: string) => {
    const normalized = normalizeGmailAddress(value);
    if (!isValidGmailAddress(normalized)) {
      setInviteCheck({ status: "idle" });
      return false;
    }
    setInviteCheck({ status: "checking" });
    try {
      const result = await checkHotspotInviteTarget({ data: { email: normalized } });
      if (!result.ok) {
        setInviteCheck({ status: "idle" });
        toast.error(result.error || "Could not check this account.");
        return false;
      }
      if (result.registered) {
        setInviteCheck({ status: "registered" });
        return true;
      }
      setInviteCheck(result.suggestion ? { status: "missing", suggestion: result.suggestion } : { status: "missing" });
      return false;
    } catch (error) {
      setInviteCheck({ status: "idle" });
      toast.error(error instanceof Error ? error.message : "Could not check this account.");
      return false;
    }
  };

  const addPerson = async () => {
    const normalizedEmail = normalizeGmailAddress(email);
    if (!isValidGmailAddress(normalizedEmail)) {
      setEmailError("Enter a valid Gmail address, such as name@gmail.com.");
      setInviteCheck({ status: "idle" });
      return;
    }
    setEmailError(null);
    setEmail(normalizedEmail);
    setBusy(true);
    try {
      const targetIsRegistered = await validateInviteTarget(normalizedEmail);
      if (!targetIsRegistered) return;
      const res = await inviteTeamMember({
        data: { email: normalizedEmail, maxGmailProfiles: maxGmails },
      });
      if (!res.ok) {
        toast.error(res.error || "Could not share access");
        return;
      }
      fireConfetti();
      toast.success(`Hotspot sending access shared with ${normalizedEmail}`);
      setEmail("");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not share access");
    } finally {
      setBusy(false);
    }
  };

  const accept = async () => {
    setBusy(true);
    try {
      const res = await acceptTeamInvite({ data: {} });
      if (!res.ok) {
        toast.error(res.error || "No pending hotspot access for this login");
        return;
      }
      fireConfetti();
      toast.success("Hotspot access active — you can send using your existing connected Gmail accounts.");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Accept failed");
    } finally {
      setBusy(false);
    }
  };

  const saveCap = async (seatId: string) => {
    setBusy(true);
    try {
      const res = await updateAssistantSeat({
        data: { seatId, maxGmailProfiles: editingCap, shareSnippets: editingShareSnippets },
      });
      if (!res.ok) {
        toast.error(res.error || "Could not update limit");
        return;
      }
      toast.success(`Updated limit to ${editingCap} Gmail(s)`);
      setEditingSeatId(null);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  };

  const disconnectHotspot = async () => {
    if (!window.confirm("Disconnect from this shared Hotspot? You will lose access to the owner's shared subscription.")) return;
    setBusy(true);
    try {
      const res = await leaveTeamHotspot();
      if (!res.ok) { toast.error(res.error || "Could not disconnect from Hotspot"); return; }
      toast.success("You are disconnected from the shared Hotspot.");
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not disconnect from Hotspot");
    } finally { setBusy(false); }
  };

  const revoke = async (seatId: string) => {
    if (!window.confirm("Stop sharing hotspot access with this user?")) return;
    setBusy(true);
    try {
      const res = await revokeTeamSeat({ data: { seatId } });
      if (!res.ok) {
        toast.error(res.error || "Could not remove");
        return;
      }
      toast.success("Access removed");
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async (seat: TeamSeatView) => {
    const link = `${window.location.origin}/app?team_invite=${seat.invite_token}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(seat.id);
      toast.success("Invite link copied");
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.message(link);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 p-8 text-sm text-ink-soft">
        <Loader2 className="size-4 animate-spin" /> Loading…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-brand-soft p-2">
          <Users className="size-5 text-brand" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-bold text-ink">Hotspot Access</h2>
          <p className="mt-0.5 text-[12px] leading-snug text-ink-soft">
            Share your subscription's sending allowance with other people. Everyone keeps their own login,
            existing Gmail connections, campaigns and private data. All member sending is counted together against your subscription's total allowance.
          </p>
        </div>
        {onClose && (
          <button data-tour="settings-subpage-back" type="button" onClick={onClose} className="text-[12px] font-semibold text-brand">
            Close
          </button>
        )}
      </div>

      {sharingBlocked && (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-[12px] text-amber-900">
          <p className="font-bold">Hotspot sharing automatically paused</p>
          <p className="mt-1">{sharingBlockReason ?? "A subscription warning is active. Members cannot use the shared plan until the warning clears."}</p>
        </div>
      )}

      {canManage && gmailPool && (
        <div className="rounded-xl border border-line bg-soft px-3 py-2.5 text-[11.5px] text-ink-soft">
          <p className="font-bold text-ink">Shared Gmail connection limit</p>
          <p className="mt-1">
            {gmailPool.planLimit} maximum Gmail profiles · {gmailPool.reserved} currently connected across the Hotspot · {gmailPool.remaining} connection(s) available
          </p>
          <p className="mt-1">This connection limit is separate from your shared sending allowance. Members can send from Gmail accounts they already connected.</p>
          {gmailPool.remaining < 1 && (
            <p className="mt-1 font-semibold text-amber-700">The Gmail connection limit is full. Existing connected accounts can still use the shared sending allowance.</p>
          )}
        </div>
      )}

      {membership && !canManage && (
        <div data-tour="settings-hotspot-members" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-[12px] text-emerald-900">
          <p>Connected to shared Hotspot. You can use your existing Gmail connections with the shared subscription sending allowance.</p>
          <button type="button" disabled={busy} onClick={() => void disconnectHotspot()}
            className="mt-2 rounded-full border border-emerald-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-emerald-800 disabled:opacity-50">
            Disconnect Hotspot
          </button>
        </div>
      )}

      {!loading && !canManage && !membership && !pendingInvite && (
        <div className="rounded-xl border border-line bg-soft px-3 py-3 text-[12px] leading-relaxed text-ink-soft">
          Hotspot sharing is available with any active paid subscription: <strong className="text-ink">Starter</strong>,{" "}
          <strong className="text-ink">Standard</strong>, <strong className="text-ink">Premium</strong>,{" "}
          <strong className="text-ink">Elite Connectere ProMaxx</strong>, or <strong className="text-ink">Company</strong>.
        </div>
      )}

      {!membership && pendingInvite && (
        <div className="rounded-xl border border-line bg-soft px-3 py-3 text-[12px] text-ink-soft">
          A hotspot invitation is waiting for {pendingInvite.member_email}.
          <button
            type="button"
            disabled={busy}
            onClick={() => void accept()}
            className="mt-2 block w-full rounded-full bg-brand py-2 text-center text-[12px] font-semibold text-white"
          >
            Accept hotspot access
          </button>
        </div>
      )}

      {canManage && (
        <>
          <div className="rounded-xl border border-line bg-card p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-ink-soft">
              Shared Hotspot Access · {seats.length} member(s)
            </p>
            <input
              data-tour="settings-hotspot-invite"
              type="text"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => { setEmail(e.target.value); setEmailError(null); setInviteCheck({ status: "idle" }); }}
              onBlur={() => {
                const normalized = normalizeGmailAddress(email);
                setEmail(normalized);
                if (normalized) void validateInviteTarget(normalized);
              }}
              placeholder="username or username@gmail.com"
              aria-invalid={Boolean(emailError)}
              className="mt-2 w-full rounded-xl border border-line px-3 py-2 text-[13px] outline-none focus:border-ink/30"
            />
            {emailError && (
              <p role="alert" className="mt-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-blue-900">
                {emailError}
              </p>
            )}
            {inviteCheck.status === "checking" && (
              <p className="mt-1.5 text-[11px] text-ink-soft">Checking whether this person has a registered account…</p>
            )}
            {inviteCheck.status === "registered" && (
              <p className="mt-1.5 text-[11px] font-medium text-emerald-700">Registered account found. You can share Hotspot access.</p>
            )}
            {inviteCheck.status === "missing" && (
              <div role="status" className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                <p className="font-semibold">This Gmail is not linked to an active, verified Elite Connectere account.</p>
                {inviteCheck.suggestion ? (
                  <button
                    type="button"
                    onClick={() => {
                      const suggestedEmail = inviteCheck.suggestion!.email;
                      setEmail(suggestedEmail);
                      void validateInviteTarget(suggestedEmail);
                    }}
                    className="mt-2 w-full rounded-lg border border-amber-400 bg-white px-2.5 py-2 text-left font-semibold text-amber-900"
                  >
                    {"Did you mean "}{inviteCheck.suggestion.name ? inviteCheck.suggestion.name + " · " : ""}{inviteCheck.suggestion.email}{"? Tap to use this account."}
                  </button>
                ) : (
                  <p className="mt-1">Ask the person to register and verify their email before inviting them.</p>
                )}
              </div>
            )}
            <label className="hidden mt-2 flex items-center justify-between gap-2 text-[12px] text-ink">
              <span>Max Gmails they can connect</span>
              <input
                data-tour="settings-hotspot-allocation"
                type="number"
                min={1}
                max={Math.max(1, gmailPool?.remaining ?? 75)}
                value={maxGmails}
                onChange={(e) => setMaxGmails(Math.min(Math.max(1, gmailPool?.remaining ?? 75), Math.max(1, Number(e.target.value) || 1)))}
                className="w-20 rounded-lg border border-line px-2 py-1 text-right text-[13px] font-semibold"
              />
            </label>
            <button
              data-tour="settings-hotspot-share"
              type="button"
              disabled={busy || sharingBlocked || !email.trim()}
              onClick={() => void addPerson()}
              className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-full bg-brand px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-50"
            >
              <UserPlus className="size-3.5" /> Share access
            </button>
          </div>

          <ul data-tour="settings-hotspot-members" className="space-y-2">
            {seats.length === 0 && (
              <li className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-[12px] text-ink-soft">
                No one connected yet. Invite members to share your subscription's sending allowance.
              </li>
            )}
            {seats.map((s) => (
              <li
                key={s.id}
                className="flex items-center gap-2 rounded-xl border border-line bg-card px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-ink">{s.member_email}</p>
                  <p className="text-[11px] text-ink-soft">
                    {s.status === "active" ? "Active · shared sending access" : "Invitation pending"}
                  </p>
                </div>
                {s.status === "pending" && (
                  <button
                    type="button"
                    onClick={() => void copyLink(s)}
                    className="rounded-lg border border-line p-1.5 text-ink-soft hover:text-brand"
                    title="Copy invite link"
                  >
                    {copiedId === s.id ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  </button>
                )}
                {editingSeatId === s.id ? (
                  <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, (gmailPool?.remaining ?? 0) + (s.max_gmail_profiles ?? 1))}
                        value={editingCap}
                        onChange={(e) =>
                          setEditingCap(Math.min(Math.max(1, (gmailPool?.remaining ?? 0) + (s.max_gmail_profiles ?? 1)), Math.max(1, Number(e.target.value) || 1)))
                        }
                        className="w-14 rounded-md border border-brand px-1.5 py-1 text-center text-[12px] font-bold"
                        title="Max Gmails"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void saveCap(s.id)}
                        className="rounded-lg bg-brand p-1.5 text-white hover:opacity-90"
                        title="Save"
                      >
                        <Check className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSeatId(null)}
                        className="rounded-lg border border-line p-1.5 text-ink-soft hover:text-ink"
                        title="Cancel"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                    <label className="flex items-center gap-1.5 text-[10px] text-ink-soft">
                      <input
                        type="checkbox"
                        checked={editingShareSnippets}
                        onChange={(e) => setEditingShareSnippets(e.target.checked)}
                      />
                      Can use my snippets
                    </label>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSeatId(s.id);
                      setEditingCap(s.max_gmail_profiles ?? 1);
                      setEditingShareSnippets(Boolean(s.share_snippets));
                    }}
                    className="hidden rounded-lg border border-line p-1.5 text-ink-soft hover:text-brand"
                    title="Edit member settings"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void revoke(s.id)}
                  className="rounded-lg border border-line p-1.5 text-ink-soft hover:text-red-600"
                  title="Remove"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
