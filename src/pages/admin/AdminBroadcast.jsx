import { useCallback, useEffect, useState } from "react";
import api from "../../api/axios.api";
import toast from "react-hot-toast";
import {
  Lock, Send, Users, MessageSquare, CheckCheck, Wifi, Battery,
  X, Ban, Play, Eye, AlertTriangle,
} from "lucide-react";

const AUDIENCES = [
  { key: "ALL", label: "All Members", hint: "Every member who is not archived." },
  { key: "ACTIVE", label: "Active Only", hint: "Members whose latest membership is active." },
  { key: "EXPIRED", label: "Expired Only", hint: "Members whose latest membership has expired." },
  { key: "ARCHIVED", label: "Archived", hint: "Archived members only." },
];

const BROADCAST_STATUS_STYLE = {
  queued: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  sending: "bg-green-500/10 text-green-400 border-green-500/20",
  paused: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  cancelled: "bg-gray-500/10 text-gray-400 border-gray-500/20",
};

const RECIPIENT_STATUS_STYLE = {
  pending: "text-gray-400 border-gray-500/30",
  sending: "text-blue-400 border-blue-500/30",
  sent: "text-green-400 border-green-500/30",
  failed: "text-red-400 border-red-500/30",
  skipped: "text-yellow-400 border-yellow-500/30",
  cancelled: "text-gray-500 border-gray-600/30",
};

const RECIPIENT_FILTERS = ["all", "sent", "failed", "skipped", "pending", "cancelled"];

const fmtDateTime = (d) =>
  d
    ? new Date(d).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";

export default function AdminBroadcast() {
  const [admin, setAdmin] = useState(null);
  const [adminLoading, setAdminLoading] = useState(true);

  const [messageText, setMessageText] = useState("");
  const [targetAudience, setTargetAudience] = useState("ALL");
  const [isSending, setIsSending] = useState(false);
  const [preview, setPreview] = useState(null); // { count, estimatedMinutes, intervalSeconds }
  const [previewLoading, setPreviewLoading] = useState(false);
  const [waConnected, setWaConnected] = useState(null); // null = unknown

  const [history, setHistory] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState(null); // { broadcast, recipients, pagination }
  const [detailFilter, setDetailFilter] = useState("all");
  const [detailPage, setDetailPage] = useState(1);

  useEffect(() => {
    const fetchAdmin = async () => {
      try {
        const { data } = await api.get("/admin/get/me");
        setAdmin(data?.admin ?? null);
      } catch {
        setAdmin(null);
      } finally {
        setAdminLoading(false);
      }
    };
    fetchAdmin();
  }, []);

  const isSuperAdmin = admin?.isSuperAdmin ?? false;
  const isAllowed = isSuperAdmin || !!admin?.offers?.allow;
  const isReadOnly = !isSuperAdmin && !!admin?.offers?.isReadOnly;
  const canEdit = isAllowed && !isReadOnly;

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.get("/admin/broadcast/history?limit=20");
      setHistory(res.data?.data?.items ?? []);
    } catch (err) {
      console.error("Fetch broadcast history error:", err);
    }
  }, []);

  const loadWaStatus = useCallback(async () => {
    try {
      const res = await api.get("/admin/broadcast/whatsapp-status");
      setWaConnected(!!res.data?.data?.connected);
    } catch {
      setWaConnected(null);
    }
  }, []);

  const loadDetail = useCallback(async () => {
    if (!selectedId) return;
    try {
      const params = new URLSearchParams({ page: String(detailPage), limit: "50" });
      if (detailFilter !== "all") params.set("status", detailFilter);
      const res = await api.get(`/admin/broadcast/${selectedId}?${params.toString()}`);
      setDetail(res.data?.data ?? null);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load broadcast details");
    }
  }, [selectedId, detailFilter, detailPage]);

  useEffect(() => {
    if (isAllowed) {
      loadHistory();
      loadWaStatus();
    }
  }, [isAllowed, loadHistory, loadWaStatus]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (!isAllowed) return;
    let stale = false;
    setPreviewLoading(true);
    api
      .get(`/admin/broadcast/audience-preview?audience=${targetAudience}`)
      .then((res) => !stale && setPreview(res.data?.data ?? null))
      .catch(() => !stale && setPreview(null))
      .finally(() => !stale && setPreviewLoading(false));
    return () => {
      stale = true;
    };
  }, [targetAudience, isAllowed]);

  const hasRunning = history.some((b) => ["queued", "sending"].includes(b.status));
  useEffect(() => {
    if (!hasRunning) return;
    const t = setInterval(() => {
      loadHistory();
      loadDetail();
    }, 5000);
    return () => clearInterval(t);
  }, [hasRunning, loadHistory, loadDetail]);

  const insertTag = (tag) => setMessageText((prev) => prev + tag);

  const handleBroadcast = async (e) => {
    e.preventDefault();

    if (!messageText.trim()) {
      toast.error("Please write a message first");
      return;
    }

    const count = preview?.count ?? 0;
    const minutes = preview?.estimatedMinutes ?? 0;
    const audienceLabel = AUDIENCES.find((a) => a.key === targetAudience)?.label ?? targetAudience;
    const confirmMessage =
      `Send this message to ${count} member(s) (${audienceLabel})?\n\n` +
      `Messages go out one at a time, 1 every ${preview?.intervalSeconds ?? 30} seconds ` +
      `(about ${minutes} min in total).`;
    if (!window.confirm(confirmMessage)) return;

    setIsSending(true);
    try {
      const res = await api.post("/admin/broadcast/send", {
        message: messageText,
        audience: targetAudience,
      });
      toast.success(res.data?.message || "Broadcast started");
      setMessageText("");
      await loadHistory();
      setSelectedId(res.data?.data?._id ?? null);
      setDetailFilter("all");
      setDetailPage(1);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to start broadcast");
    } finally {
      setIsSending(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm("Cancel this broadcast? Messages not sent yet will not be sent.")) return;
    try {
      await api.patch(`/admin/broadcast/${id}/cancel`);
      toast.success("Broadcast cancelled");
      loadHistory();
      loadDetail();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to cancel");
    }
  };

  const handleResume = async (id) => {
    try {
      await api.patch(`/admin/broadcast/${id}/resume`);
      toast.success("Broadcast resumed");
      setTimeout(() => {
        loadHistory();
        loadDetail();
      }, 1500);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to resume");
    }
  };

  const openDetail = (id) => {
    setSelectedId(id);
    setDetailFilter("all");
    setDetailPage(1);
    setDetail(null);
  };

  if (adminLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-black text-gray-500 tracking-widest">
        LOADING...
      </div>
    );
  }

  if (!isAllowed) {
    return (
      <div className="p-6 flex flex-col items-center justify-center h-[60vh] text-center text-white">
        <Lock size={40} className="text-red-600 mb-4" />
        <h2 className="text-lg font-bold mb-1">Access restricted</h2>
        <p className="text-gray-400 text-sm">You don't have permission to view broadcasts.</p>
      </div>
    );
  }

  const previewText = messageText
    .replace(/\{name\}/gi, "Rahul")
    .replace(/\{phone\}/gi, "98XXXXXX10");
  const audienceHint = AUDIENCES.find((a) => a.key === targetAudience)?.hint;
  const composerDisabled = !canEdit || isSending || waConnected === false;

  return (
    <div className="p-4 sm:p-8 text-white min-h-screen bg-[#0a0a0a]">
      {/* HEADER BANNER */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-black via-neutral-900 to-black border border-red-600/25 p-6 sm:p-8 mb-8">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-4xl font-black tracking-widest">
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-red-800">
                  BROADCAST
                </span>
              </h1>
              {isReadOnly && (
                <span className="flex items-center gap-1 text-[10px] font-bold tracking-wide text-yellow-500 bg-yellow-500/10 px-3 py-1.5 rounded-full border border-yellow-500/20">
                  <Lock size={12} />
                  READ ONLY
                </span>
              )}
              {waConnected !== null && (
                <span
                  className={`flex items-center gap-1.5 text-[10px] font-bold tracking-wide px-3 py-1.5 rounded-full border ${
                    waConnected
                      ? "text-green-400 bg-green-500/10 border-green-500/20"
                      : "text-red-400 bg-red-500/10 border-red-500/20"
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${waConnected ? "bg-green-400" : "bg-red-400"}`} />
                  WHATSAPP {waConnected ? "CONNECTED" : "DISCONNECTED"}
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-gray-400 mt-3 max-w-xl">
              Send a WhatsApp message to your members, one at a time, and see exactly who received it.
            </p>
          </div>
        </div>
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-red-600/10 blur-3xl rounded-full" />
      </div>

      {waConnected === false && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-xs text-red-300">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          WhatsApp is not connected on the server. Scan the QR code before sending a broadcast.
        </div>
      )}

      <div className="animate-fadeIn space-y-10">
        <div className="grid lg:grid-cols-2 gap-8">
          {/* LEFT SIDE: Composer */}
          <fieldset disabled={composerDisabled} className={composerDisabled ? "opacity-60 pointer-events-none" : ""}>
            <form
              onSubmit={handleBroadcast}
              className="bg-white/[0.02] backdrop-blur-sm border border-white/10 rounded-2xl p-6 sm:p-8 shadow-2xl flex flex-col h-full relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-500 to-red-800" />

              <h2 className="text-lg font-bold mb-6 flex items-center gap-2">
                <MessageSquare size={18} className="text-red-500" /> Compose Message
              </h2>

              {/* Target Audience */}
              <div className="space-y-2 mb-6">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">
                  Target Audience
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {AUDIENCES.map((a) => (
                    <button
                      key={a.key}
                      type="button"
                      onClick={() => setTargetAudience(a.key)}
                      className={`py-2.5 text-xs font-bold rounded-lg border transition-all ${
                        targetAudience === a.key
                          ? "bg-red-600/20 border-red-500 text-red-400 shadow-[0_0_15px_rgba(239,68,68,0.15)]"
                          : "bg-black/40 border-white/10 text-gray-400 hover:border-white/30"
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-gray-500 ml-1">
                  {audienceHint}{" "}
                  <span className="text-gray-300 font-bold">
                    {previewLoading
                      ? "Counting..."
                      : preview
                      ? `${preview.count} member(s), about ${preview.estimatedMinutes} min`
                      : ""}
                  </span>
                </p>
              </div>

              {/* Message Composer */}
              <div className="flex-1 flex flex-col mb-6">
                <div className="flex justify-between items-end mb-2 ml-1">
                  <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase">
                    Message Body
                  </label>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => insertTag("{name}")} className="text-[10px] font-bold bg-white/5 hover:bg-white/10 px-2.5 py-1 rounded text-gray-300 border border-white/10 transition">
                      + Name
                    </button>
                    <button type="button" onClick={() => insertTag("{phone}")} className="text-[10px] font-bold bg-white/5 hover:bg-white/10 px-2.5 py-1 rounded text-gray-300 border border-white/10 transition">
                      + Phone
                    </button>
                  </div>
                </div>

                <div className="relative flex-1">
                  <textarea
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    maxLength={4000}
                    placeholder="Type your message here...&#10;&#10;Example:&#10;Hi {name}, we miss you at the gym! Come back today and get 20% off your renewal."
                    className="w-full h-full min-h-[200px] bg-black/40 border border-white/10 rounded-xl p-4 text-sm text-white resize-none focus:outline-none focus:border-red-500/50 focus:ring-1 focus:ring-red-500/50 transition-all leading-relaxed"
                    required
                  />
                  <p className="absolute bottom-3 right-4 text-[10px] font-bold text-gray-500 bg-black/60 px-2 py-1 rounded">
                    {messageText.length} / 4000
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={!messageText.trim() || isSending || !preview?.count}
                className="w-full bg-red-600 hover:bg-red-700 p-4 rounded-xl font-black tracking-widest text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-[0_0_30px_rgba(239,68,68,0.3)] hover:shadow-[0_0_40px_rgba(239,68,68,0.5)]"
              >
                {isSending ? (
                  <span className="animate-pulse">Starting...</span>
                ) : (
                  <>
                    <Send size={18} />
                    START BROADCAST
                  </>
                )}
              </button>
            </form>
          </fieldset>

          {/* RIGHT SIDE: Live Preview (Phone Mockup) */}
          <div className="flex flex-col items-center justify-center bg-gradient-to-br from-neutral-900 to-black border border-white/10 rounded-2xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-green-500/5 blur-3xl rounded-full" />

            <div className="w-full max-w-[340px] bg-[#0b141a] rounded-[2.5rem] border-[6px] border-[#1f2c34] shadow-2xl relative overflow-hidden flex flex-col h-[600px] z-10">
              <div className="bg-[#1f2c34] text-[10px] text-gray-400 px-5 py-1.5 flex justify-between items-center z-20">
                <span>9:41</span>
                <div className="flex gap-1.5 items-center">
                  <Wifi size={12} />
                  <Battery size={14} />
                </div>
              </div>

              <div className="bg-[#1f2c34] px-4 py-3 flex items-center gap-3 z-20 border-b border-black/20">
                <div className="w-9 h-9 rounded-full bg-red-600 flex items-center justify-center text-white font-bold text-sm shadow-inner">
                  A
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-100">Alpha Gym</p>
                  <p className="text-[10px] text-green-400 font-medium">online</p>
                </div>
              </div>

              <div
                className="flex-1 p-4 relative overflow-y-auto"
                style={{ backgroundImage: "radial-gradient(circle, #ffffff05 1px, transparent 1px)", backgroundSize: "20px 20px" }}
              >
                <div className="flex justify-center mb-4">
                  <span className="bg-[#182229] text-gray-400 text-[10px] px-3 py-1 rounded-lg">TODAY</span>
                </div>

                {messageText ? (
                  <div className="bg-[#005c4b] text-gray-100 p-2.5 rounded-xl rounded-tr-none text-[13px] whitespace-pre-wrap shadow-md max-w-[90%] ml-auto relative animate-fadeIn">
                    {previewText}
                    <div className="text-[10px] text-gray-400 text-right mt-1.5 flex items-center justify-end gap-1">
                      12:00 PM <CheckCheck size={12} className="text-blue-400" />
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-gray-500 opacity-40">
                    <MessageSquare size={40} className="mb-3" />
                    <p className="text-xs text-center px-4">Your message preview will appear here as you type.</p>
                  </div>
                )}
              </div>

              <div className="bg-[#1f2c34] p-2 flex items-center gap-2 z-20">
                <div className="flex-1 bg-[#2a3942] rounded-full h-9 px-4 flex items-center text-gray-500 text-xs">
                  Type a message...
                </div>
                <div className="w-9 h-9 rounded-full bg-[#00a884] flex items-center justify-center text-white">
                  <Send size={16} />
                </div>
              </div>
            </div>

            <div className="mt-6 w-full max-w-[340px] flex items-start gap-3 bg-white/5 p-4 rounded-xl border border-white/5 text-xs text-gray-400 z-10">
              <Users size={16} className="text-red-500 shrink-0 mt-0.5" />
              <p>
                Preview uses a sample name. Each member receives their own name where you used{" "}
                <span className="font-mono text-gray-300">{"{name}"}</span>.
              </p>
            </div>
          </div>
        </div>

        {/* HISTORY */}
        <div>
          <h2 className="text-sm font-bold text-gray-400 tracking-widest uppercase mb-4 ml-1">
            Broadcast History
          </h2>

          {history.length === 0 ? (
            <div className="p-10 text-center border border-white/10 border-dashed rounded-2xl text-gray-500">
              No broadcasts yet.
            </div>
          ) : (
            <div className="space-y-4">
              {history.map((b) => {
                const done = (b.sentCount || 0) + (b.failedCount || 0) + (b.skippedCount || 0);
                const pct = b.totalRecipients ? Math.round((done / b.totalRecipients) * 100) : 0;
                const running = ["queued", "sending"].includes(b.status);
                const unfinished = running || b.status === "paused";

                return (
                  <div
                    key={b._id}
                    className={`p-5 rounded-2xl bg-gradient-to-br from-neutral-900 to-black border transition ${
                      selectedId === b._id ? "border-red-500/50" : "border-white/10"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${BROADCAST_STATUS_STYLE[b.status] || ""}`}>
                          {b.status.toUpperCase()}
                        </span>
                        <span className="text-[10px] font-bold tracking-wider text-gray-400 border border-white/10 px-2 py-1 rounded">
                          {b.audience}
                        </span>
                        <span className="text-[11px] text-gray-500">{fmtDateTime(b.createdAt)}</span>
                        {b.createdBy && (
                          <span className="text-[11px] text-gray-500">
                            by {b.createdBy.name || b.createdBy.username || "admin"}
                          </span>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => openDetail(b._id)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold tracking-widest border border-white/10 rounded-lg text-gray-300 hover:border-red-500/50 hover:text-red-400 transition"
                        >
                          <Eye size={12} /> RECIPIENTS
                        </button>
                        {b.status === "paused" && (
                          <button
                            onClick={() => handleResume(b._id)}
                            disabled={!canEdit}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold tracking-widest border border-green-600/50 text-green-400 rounded-lg hover:bg-green-600/20 transition disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Play size={12} /> RESUME
                          </button>
                        )}
                        {unfinished && (
                          <button
                            onClick={() => handleCancel(b._id)}
                            disabled={!canEdit}
                            className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold tracking-widest border border-red-600/50 text-red-400 rounded-lg hover:bg-red-600/20 transition disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Ban size={12} /> CANCEL
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-gray-300 whitespace-pre-wrap line-clamp-3 mb-4">{b.message}</p>

                    <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden mb-2">
                      <div className="h-full bg-gradient-to-r from-red-500 to-red-700 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-gray-400">
                      <span>{done} / {b.totalRecipients} processed</span>
                      <span className="text-green-400">{b.sentCount || 0} sent</span>
                      <span className="text-red-400">{b.failedCount || 0} failed</span>
                      <span className="text-yellow-400">{b.skippedCount || 0} not on WhatsApp</span>
                    </div>
                    {b.status === "paused" && b.pauseReason && (
                      <p className="mt-2 text-[11px] text-yellow-400">Paused: {b.pauseReason}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RECIPIENT DETAIL */}
        {selectedId && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-gray-300 tracking-widest uppercase">Delivery Log</h2>
              <button
                onClick={() => {
                  setSelectedId(null);
                  setDetail(null);
                }}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 mb-4">
              {RECIPIENT_FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => {
                    setDetailFilter(f);
                    setDetailPage(1);
                  }}
                  className={`px-3 py-1.5 text-[10px] font-bold tracking-widest rounded-lg border transition ${
                    detailFilter === f
                      ? "bg-red-600/20 border-red-500 text-red-400"
                      : "border-white/10 text-gray-400 hover:border-white/30"
                  }`}
                >
                  {f.toUpperCase()}
                </button>
              ))}
            </div>

            {!detail ? (
              <p className="text-gray-500 text-sm">Loading...</p>
            ) : detail.recipients.length === 0 ? (
              <p className="text-gray-500 text-sm">No recipients for this filter.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="text-gray-500 tracking-widest uppercase text-[10px] border-b border-white/10">
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Phone</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Sent at</th>
                      <th className="py-2">Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.recipients.map((r) => (
                      <tr key={r._id} className="border-b border-white/5">
                        <td className="py-2 pr-4 text-white">{r.name || "-"}</td>
                        <td className="py-2 pr-4 text-gray-400 font-mono">{r.phone}</td>
                        <td className="py-2 pr-4">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${RECIPIENT_STATUS_STYLE[r.status] || ""}`}>
                            {r.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2 pr-4 text-gray-400">{fmtDateTime(r.sentAt)}</td>
                        <td className="py-2 text-red-400/80">{r.error || ""}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {detail?.pagination?.pages > 1 && (
              <div className="flex items-center justify-between mt-4 text-xs text-gray-400">
                <button
                  onClick={() => setDetailPage((p) => Math.max(1, p - 1))}
                  disabled={detailPage <= 1}
                  className="px-3 py-1.5 border border-white/10 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:border-white/30"
                >
                  PREV
                </button>
                <span>
                  Page {detail.pagination.page} of {detail.pagination.pages}
                </span>
                <button
                  onClick={() => setDetailPage((p) => Math.min(detail.pagination.pages, p + 1))}
                  disabled={detailPage >= detail.pagination.pages}
                  className="px-3 py-1.5 border border-white/10 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:border-white/30"
                >
                  NEXT
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <style>
        {`
          .animate-fadeIn {
            animation: fadeIn 0.4s ease-out;
          }
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}
      </style>
    </div>
  );
}