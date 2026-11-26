import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X, Plus, Pencil, Trash2, Check, Loader2, Gift, ReceiptText, Lock, UserRound, PenLine } from "lucide-react";
import toast from "react-hot-toast";
import {
  createTrainerBonus,
  editTrainerBonus,
  deleteTrainerBonus,
  fetchTrainerBonuses,
} from "../../api/admin.api";

const PURPLE = "#a855f7";

const inr = (n) =>
  `₹${(Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const fmtDate = (d) => {
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

const fmtDateTime = (d) => {
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

// createdBy / editedBy come populated as admin objects.
// if the admin was deleted (null) or it's still a raw id string, fall back safely
const adminName = (admin) =>
  (admin && typeof admin === "object" ? admin?.username || admin?.email : null) || "Unknown admin";

// api returns the full ApiResponse ({ statusCode, data, message }) -> grab .data
const unwrap = (res) => res?.data ?? res;
const errMsg = (err, fallback) => err?.response?.data?.message || fallback;

const EMPTY_FORM = { amount: "", reference: "" };

export default function TrainerBonusModal({
  trainer,
  canEdit = false,
  canDelete = canEdit,
  onClose,
  onChanged,
}) {
  const [bonuses, setBonuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const amountRef = useRef(null);

  // silent = refresh the list without flashing skeletons (used after create/edit/delete)
  const load = useCallback(
    async ({ silent = false } = {}) => {
      try {
        if (!silent) setLoading(true);
        const list = unwrap(await fetchTrainerBonuses(trainer._id));
        setBonuses(Array.isArray(list) ? list : []);
      } catch (err) {
        toast.error(errMsg(err, "Couldn't load bonuses"));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [trainer._id]
  );

  useEffect(() => {
    load();
  }, [load]);

  // esc to close + lock page scroll while open
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const sorted = useMemo(
    () => [...bonuses].sort((a, b) => new Date(b?.createdAt || 0) - new Date(a?.createdAt || 0)),
    [bonuses]
  );

  const stats = useMemo(() => {
    const now = new Date();
    let total = 0;
    let month = 0;
    bonuses.forEach((b) => {
      const amt = Number(b?.bonusAmount) || 0;
      total += amt;
      const d = new Date(b?.createdAt);
      if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) month += amt;
    });
    return { total, month, count: bonuses.length };
  }, [bonuses]);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const startEdit = (b) => {
    setEditingId(b._id);
    setConfirmId(null);
    setForm({ amount: String(b?.bonusAmount ?? ""), reference: b?.referrence ?? "" });
    requestAnimationFrame(() => amountRef.current?.focus());
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!canEdit || saving) return;

    const amount = Number(form.amount);
    const reference = form.reference.trim();

    if (!amount || amount <= 0) return toast.error("Enter a bonus amount greater than 0");
    if (!reference) return toast.error("Add a reference so you remember what this bonus was for");

    const payload = { bonusAmount: amount, referrence: reference };

    try {
      setSaving(true);
      if (editingId) {
        await editTrainerBonus(editingId, payload);
        toast.success("Bonus updated");
      } else {
        await createTrainerBonus(trainer._id, payload);
        toast.success("Bonus added");
      }
      // modal stays open on purpose - admin closes it manually
      resetForm();
      await load({ silent: true });
      onChanged?.();
    } catch (err) {
      toast.error(errMsg(err, editingId ? "Couldn't update bonus" : "Couldn't add bonus"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    try {
      setDeletingId(id);
      await deleteTrainerBonus(id);
      toast.success("Bonus deleted");
      if (editingId === id) resetForm();
      setConfirmId(null);
      await load({ silent: true });
      onChanged?.();
    } catch (err) {
      toast.error(errMsg(err, "Couldn't delete bonus"));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Bonuses for ${trainer.fullName}`}
    >
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />

      <div
        className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl border border-white/10 sm:max-w-2xl sm:rounded-2xl"
        style={{
          background: "linear-gradient(170deg, #121012 0%, #0a0a0a 55%)",
          boxShadow: "0 30px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(168,85,247,0.08)",
        }}
      >
        <div
          className="h-px w-full shrink-0"
          style={{ background: `linear-gradient(90deg, transparent, ${PURPLE}, transparent)` }}
        />

        {/* header */}
        <div className="flex shrink-0 items-center gap-4 px-5 pb-4 pt-5 sm:px-6">
          <img
            src={trainer.avatar?.url}
            alt={trainer.fullName}
            className="h-12 w-12 rounded-xl object-cover"
            style={{ border: "1.5px solid rgba(168,85,247,0.4)" }}
          />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-black tracking-wide text-white">
              Bonuses · {trainer.fullName}
            </h2>
            <p className="mt-0.5 text-xs text-white/40">
              Extra payouts on top of salary. Every entry keeps a reference.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg border border-white/10 p-2 text-white/50 transition hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400/70"
          >
            <X size={16} />
          </button>
        </div>

        {/* totals */}
        <div
          className="mx-5 flex shrink-0 items-stretch rounded-xl sm:mx-6"
          style={{ background: "rgba(168,85,247,0.06)", border: "1px solid rgba(168,85,247,0.16)" }}
        >
          <Stat label="This month" value={inr(stats.month)} strong />
          <div className="my-3 w-px" style={{ background: "rgba(168,85,247,0.2)" }} />
          <Stat label="All time" value={inr(stats.total)} />
          <div className="my-3 w-px" style={{ background: "rgba(168,85,247,0.2)" }} />
          <Stat label="Entries" value={stats.count} />
        </div>

        {/* scrollable body */}
        <div className="mt-5 min-h-0 flex-1 overflow-y-auto px-5 pb-6 sm:px-6">
          {/* form */}
          {canEdit ? (
            <form
              onSubmit={submit}
              className="rounded-xl p-4 transition-colors"
              style={{
                background: "rgba(255,255,255,0.025)",
                border: `1px solid ${editingId ? "rgba(168,85,247,0.55)" : "rgba(255,255,255,0.08)"}`,
              }}
            >
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-bold text-white/85">
                  {editingId ? "Editing bonus" : "Add a bonus"}
                </p>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs font-semibold text-white/45 transition hover:text-white"
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
                <label className="block">
                  <span className="mb-1.5 block text-xs text-white/45">Amount</span>
                  <div className="flex items-center rounded-lg border border-white/10 bg-black/40 transition focus-within:border-purple-500/70">
                    <span className="pl-3 text-sm font-bold text-purple-400">₹</span>
                    <input
                      ref={amountRef}
                      type="number"
                      inputMode="decimal"
                      min="1"
                      step="any"
                      value={form.amount}
                      onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                      placeholder="0"
                      className="w-full bg-transparent px-2 py-2.5 text-lg font-black text-white outline-none placeholder:text-white/15"
                    />
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs text-white/45">Reference</span>
                  <input
                    type="text"
                    value={form.reference}
                    onChange={(e) => setForm((f) => ({ ...f, reference: e.target.value }))}
                    placeholder="e.g. Sold 3 yearly plans in October"
                    maxLength={120}
                    className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-3 text-sm text-white outline-none transition placeholder:text-white/20 focus:border-purple-500/70"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-extrabold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300/70 disabled:cursor-not-allowed disabled:opacity-60"
                style={{ background: "linear-gradient(90deg, #7e22ce, #a855f7)" }}
              >
                {saving ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : editingId ? (
                  <Check size={16} />
                ) : (
                  <Plus size={16} />
                )}
                {saving ? "Saving…" : editingId ? "Save changes" : "Add bonus"}
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs text-amber-400/90">
              <Lock size={13} /> View-only access. You can see bonuses but not change them.
            </div>
          )}

          {/* ledger */}
          <div className="mb-3 mt-6 flex items-center gap-2">
            <ReceiptText size={14} className="text-white/35" />
            <p className="text-sm font-bold text-white/75">History</p>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[88px] animate-pulse rounded-xl bg-white/[0.04]" />
              ))}
            </div>
          ) : sorted.length === 0 ? (
            <div className="flex flex-col items-center rounded-xl border border-dashed border-white/10 px-6 py-10 text-center">
              <span
                className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl"
                style={{ background: "rgba(168,85,247,0.1)", color: PURPLE }}
              >
                <Gift size={20} />
              </span>
              <p className="text-sm font-bold text-white/80">No bonuses yet</p>
              <p className="mt-1 max-w-xs text-xs text-white/40">
                {canEdit
                  ? `Add the first one above to start ${trainer.fullName?.split(" ")[0] || "this trainer"}'s bonus history.`
                  : "Nothing has been added for this trainer."}
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {sorted.map((b) => {
                const isEditing = editingId === b._id;
                const isConfirming = confirmId === b._id;
                const isDeleting = deletingId === b._id;

                return (
                  <li
                    key={b._id}
                    className="rounded-xl px-4 py-3.5 transition-colors"
                    style={{
                      background: isConfirming ? "rgba(239,68,68,0.07)" : "rgba(255,255,255,0.03)",
                      border: `1px solid ${
                        isConfirming
                          ? "rgba(239,68,68,0.4)"
                          : isEditing
                          ? "rgba(168,85,247,0.55)"
                          : "rgba(255,255,255,0.07)"
                      }`,
                    }}
                  >
                    {isConfirming ? (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-sm text-white/80">
                          Delete <span className="font-black text-white">{inr(b?.bonusAmount)}</span>? This
                          can't be undone.
                        </p>
                        <div className="flex gap-2">
                          <button
                            onClick={() => setConfirmId(null)}
                            disabled={isDeleting}
                            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-bold text-white/60 transition hover:text-white"
                          >
                            Keep
                          </button>
                          <button
                            onClick={() => remove(b._id)}
                            disabled={isDeleting}
                            className="flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-red-500 disabled:opacity-60"
                          >
                            {isDeleting && <Loader2 size={12} className="animate-spin" />}
                            Delete
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-lg font-black leading-none" style={{ color: PURPLE }}>
                            {inr(b?.bonusAmount)}
                          </p>
                          <p className="mt-1.5 break-words text-sm text-white/70">{b?.referrence}</p>

                          {/* audit trail */}
                          <div className="mt-2.5 space-y-1 text-[11px] text-white/35">
                            <p className="flex flex-wrap items-center gap-x-1.5">
                              <UserRound size={11} className="shrink-0 text-white/25" />
                              <span>Added by</span>
                              <span className="font-semibold text-white/60">{adminName(b?.createdBy)}</span>
                              <span className="text-white/20">·</span>
                              <span>{fmtDateTime(b?.createdAt)}</span>
                            </p>
                            {b?.editedBy && (
                              <p className="flex flex-wrap items-center gap-x-1.5">
                                <PenLine size={11} className="shrink-0 text-purple-400/50" />
                                <span>Edited by</span>
                                <span className="font-semibold text-purple-300/80">
                                  {adminName(b?.editedBy)}
                                </span>
                                <span className="text-white/20">·</span>
                                <span>{fmtDateTime(b?.updatedAt)}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        {(canEdit || canDelete) && (
                          <div className="flex shrink-0 gap-1.5">
                            {canEdit && (
                              <button
                                onClick={() => startEdit(b)}
                                aria-label="Edit bonus"
                                title="Edit"
                                className="rounded-lg border border-white/10 p-2 text-white/45 transition hover:border-purple-500/50 hover:text-purple-400"
                              >
                                <Pencil size={14} />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                onClick={() => setConfirmId(b._id)}
                                aria-label="Delete bonus"
                                title="Delete"
                                className="rounded-lg border border-white/10 p-2 text-white/45 transition hover:border-red-500/50 hover:text-red-400"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, strong = false }) {
  return (
    <div className="flex-1 px-3 py-3.5 text-center">
      <p className="text-[11px] text-purple-300/50">{label}</p>
      <p
        className="mt-0.5 text-lg font-black"
        style={{ color: strong ? PURPLE : "rgba(168,85,247,0.7)" }}
      >
        {value}
      </p>
    </div>
  );
}