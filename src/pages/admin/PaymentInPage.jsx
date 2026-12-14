import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { X, Plus, Download, Pencil, Trash2, Lock } from "lucide-react";
import * as XLSX from "xlsx";
import { fetchAllTransactions, createPaymentIn } from "../../api/admin.api.js";
import api from "../../api/axios.api.js";

const CREDIT_SOURCES = [
  "subscription", "supplement", "personal-training", "online-personal-training", "cafe", "paymentin",
];

const SOURCE_LABELS = {
  all: "All Sources", subscription: "Subscription", supplement: "Supplement",
  "personal-training": "Personal Training", "online-personal-training": "Online Personal Training", cafe: "Cafe",
  expense: "Expense", paymentin: "Payment In",
};

const fmt = (n) => Math.round(n).toLocaleString("en-IN");

const inputCls =
  "w-full bg-neutral-900 border border-white/10 px-3 py-2.5 rounded-lg text-sm text-white focus:outline-none focus:border-red-600/40 transition-colors placeholder:text-gray-600";
const labelCls = "text-xs text-gray-400 font-semibold uppercase";

const StatCard = ({ label, value, sub, color = "text-white" }) => (
  <div className="flex flex-col rounded-xl bg-gradient-to-br from-black via-neutral-900 to-black border border-white/10 p-5">
    <p className="text-[10px] text-gray-500 tracking-widest uppercase font-semibold">{label}</p>
    <p className={`text-2xl font-black mt-2 ${color}`}>₹{value}</p>
    {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
  </div>
);

const SectionLabel = ({ children }) => (
  <p className="text-[10px] text-gray-500 tracking-widest uppercase font-semibold px-1">{children}</p>
);

const PaymentFormFields = ({ data, setData }) => (
  <div className="space-y-4">
    <div className="space-y-1.5">
      <label className={labelCls}>Title *</label>
      <input
        className={inputCls}
        placeholder="Title"
        value={data.title}
        onChange={(e) => setData({ ...data, title: e.target.value })}
      />
    </div>
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1.5">
        <label className={labelCls}>Amount (₹) *</label>
        <input
          type="number"
          className={inputCls}
          placeholder="0"
          value={data.amount}
          onChange={(e) => setData({ ...data, amount: e.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <label className={labelCls}>Payment Method</label>
        <select
          className={inputCls + " appearance-none cursor-pointer"}
          value={data.paymentMethod}
          onChange={(e) => setData({ ...data, paymentMethod: e.target.value })}
        >
          <option value="cash">Cash</option>
          <option value="upi">UPI</option>
          <option value="card">Card</option>
          <option value="netbanking">Netbanking</option>
        </select>
      </div>
    </div>
    <div className="space-y-1.5">
      <label className={labelCls}>Category</label>
      <input
        className={inputCls}
        placeholder="e.g. Investment, Donation, Advance…"
        value={data.category}
        onChange={(e) => setData({ ...data, category: e.target.value })}
      />
    </div>
    {data.paymentMethod === "upi" && (
      <div className="space-y-1.5">
        <label className={labelCls}>UPI Transaction ID</label>
        <input
          className={inputCls}
          placeholder="e.g. 3456789012345678"
          value={data.transactionId}
          onChange={(e) => setData({ ...data, transactionId: e.target.value })}
        />
      </div>
    )}
    <div className="space-y-1.5">
      <label className={labelCls}>Remarks *</label>
      <textarea
        rows={3}
        className={inputCls + " resize-none"}
        placeholder="Brief note about this payment…"
        value={data.remarks}
        onChange={(e) => setData({ ...data, remarks: e.target.value })}
      />
    </div>
  </div>
);

const emptyForm = {
  title: "", amount: "", remarks: "",
  paymentMethod: "cash", category: "", transactionId: "",
};

const AddPaymentModal = ({ onClose, onSuccess }) => {
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!form.title.trim() || !form.remarks.trim())
      return toast.error("Title and remarks are required");
    if (!form.amount || isNaN(form.amount) || Number(form.amount) <= 0)
      return toast.error("Enter a valid amount");
    setLoading(true);
    try {
      await createPaymentIn({ ...form, amount: Number(form.amount) });
      toast.success("Payment added successfully!");
      onSuccess();
      onClose();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to add payment");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center px-4 py-6">
      <div className="bg-gradient-to-br from-black via-neutral-900 to-black w-full max-w-lg rounded-2xl border border-white/10 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center px-6 py-5 border-b border-white/10">
          <h2 className="text-base font-black tracking-widest uppercase text-white">
            Add <span className="text-red-600">Payment In</span>
          </h2>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>
        <div className="p-6">
          <PaymentFormFields data={form} setData={setForm} />
        </div>
        <div className="px-6 pb-6 flex gap-3">
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-lg border border-white/10 text-gray-400 text-xs font-extrabold hover:bg-white/5 transition">
            CANCEL
          </button>
          <button onClick={handleSubmit} disabled={loading}
            className="flex-1 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold transition disabled:opacity-50">
            {loading ? "SAVING…" : "ADD PAYMENT"}
          </button>
        </div>
      </div>
    </div>
  );
};

const EditPaymentModal = ({ payment, onClose, onSuccess }) => {
  const [form, setForm] = useState({
    title:         payment.referenceId?.title || "",
    amount:        String(payment.amount),
    remarks:       payment.referenceId?.remarks || "",
    paymentMethod: payment.paymentMethod,
    category:      payment.referenceId?.category || "",
    transactionId: payment.referenceId?.transactionId || "",
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!form.title.trim()) return toast.error("Title is required");
    if (!form.amount || isNaN(form.amount) || Number(form.amount) <= 0)
      return toast.error("Enter a valid amount");
    setLoading(true);
    try {
      await api.patch(`/admin/edit/payment/in/${payment.referenceId._id}`, {
        ...form,
        amount: Number(form.amount),
      });
      toast.success("Payment updated!");
      onSuccess();
      onClose();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to update payment");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center px-4 py-6">
      <div className="bg-gradient-to-br from-black via-neutral-900 to-black w-full max-w-lg rounded-2xl border border-white/10 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center px-6 py-5 border-b border-white/10">
          <h2 className="text-base font-black tracking-widest uppercase text-white">
            Edit <span className="text-red-600">Payment In</span>
          </h2>
          <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>
        <div className="p-6">
          <PaymentFormFields data={form} setData={setForm} />
        </div>
        <div className="px-6 pb-6 flex gap-3">
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-lg border border-white/10 text-gray-400 text-xs font-extrabold hover:bg-white/5 transition">
            CANCEL
          </button>
          <button onClick={handleSubmit} disabled={loading}
            className="flex-1 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold transition disabled:opacity-50">
            {loading ? "UPDATING…" : "UPDATE PAYMENT"}
          </button>
        </div>
      </div>
    </div>
  );
};

const DeleteWarning = ({ target, onCancel, onConfirm }) => (
  <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center px-4">
    <div className="bg-gradient-to-br from-black via-neutral-900 to-black w-full max-w-sm rounded-2xl border border-red-600/30 p-6 space-y-5">
      <div className="flex items-center justify-center w-14 h-14 rounded-full border-2 border-red-600 mx-auto">
        <span className="text-red-500 text-2xl font-black">!</span>
      </div>
      <div className="text-center space-y-2">
        <h2 className="text-base font-black tracking-widest uppercase">Delete Payment?</h2>
        <p className="text-gray-400 text-sm">
          You're about to permanently delete{" "}
          <span className="text-white font-semibold">"{target.title}"</span>.
          This will also remove its linked transaction record.
        </p>
        <p className="text-red-500 text-xs tracking-widest font-bold">THIS CANNOT BE UNDONE</p>
      </div>
      <div className="flex gap-3">
        <button onClick={onCancel}
          className="flex-1 py-2.5 rounded-lg border border-white/10 text-gray-400 text-xs font-extrabold hover:bg-white/5 transition">
          CANCEL
        </button>
        <button onClick={onConfirm}
          className="flex-1 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold transition">
          YES, DELETE
        </button>
      </div>
    </div>
  </div>
);

const calcStatBlocks = (txList, view) => {
  const validTransactions = txList.filter(
    (t) => t.status === "success"
  );

  const getAmountByMethod = (list, method) =>
    list
      .filter((t) => t.paymentMethod === method)
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  if (view === "paymentin") {
    const paymentins = validTransactions.filter(
      (t) => t.source === "paymentin"
    );

    return {
      cash: getAmountByMethod(paymentins, "cash"),
      upi: getAmountByMethod(paymentins, "upi"),
      card: getAmountByMethod(paymentins, "card"),
      netbanking: getAmountByMethod(paymentins, "netbanking"),
      razorpay: getAmountByMethod(paymentins, "razorpay"),
    };
  }

  const netByMethod = (method) => {
    const credits = validTransactions
      .filter(
        (t) =>
          CREDIT_SOURCES.includes(t.source) &&
          t.paymentMethod === method
      )
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    const debits = validTransactions
      .filter(
        (t) =>
          t.source === "expense" &&
          t.paymentMethod === method
      )
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);

    return credits - debits;
  };

  return {
    cash: netByMethod("cash"),
    upi: netByMethod("upi"),
    card: netByMethod("card"),
    netbanking: netByMethod("netbanking"),
    razorpay: netByMethod("razorpay"),
  };
};

const StatRow = ({ blocks, view }) => {
  const digitalTotal =
    blocks.upi +
    blocks.card +
    blocks.netbanking +
    blocks.razorpay;

  const netTotal =
    blocks.cash +
    digitalTotal;

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 md:gap-4">
      <StatCard
        label={view === "paymentin" ? "Cash (Payment In)" : "Net Cash (All)"}
        value={fmt(blocks.cash)}
        color={blocks.cash >= 0 ? "text-green-400" : "text-red-500"}
        sub={
          view === "all"
            ? blocks.cash >= 0
              ? "↑ Positive"
              : "↓ Negative"
            : undefined
        }
      />

      <StatCard
        label={view === "paymentin" ? "UPI (Payment In)" : "Net UPI (All)"}
        value={fmt(blocks.upi)}
        color={blocks.upi >= 0 ? "text-green-400" : "text-red-500"}
        sub={
          view === "all"
            ? blocks.upi >= 0
              ? "↑ Positive"
              : "↓ Negative"
            : undefined
        }
      />

      <StatCard
        label={view === "paymentin" ? "Cards (Payment In)" : "Net Cards (All)"}
        value={fmt(blocks.card)}
        color={blocks.card >= 0 ? "text-green-400" : "text-red-500"}
        sub={
          view === "all"
            ? blocks.card >= 0
              ? "↑ Positive"
              : "↓ Negative"
            : undefined
        }
      />

      <div className="flex flex-col rounded-xl bg-gradient-to-br from-black via-neutral-900 to-black border border-white/10 p-5">
        <p className="text-[10px] text-gray-500 tracking-widest uppercase font-semibold">
          {view === "paymentin" ? "Net Digital (Payment In)" : "Net Digital (All)"}
        </p>

        <p
          className={`text-2xl font-black mt-2 ${
            digitalTotal >= 0 ? "text-green-400" : "text-red-500"
          }`}
        >
          ₹{fmt(digitalTotal)}
        </p>

        {view === "all" && (
          <p
            className={`text-xs mt-1 ${
              digitalTotal >= 0 ? "text-green-400" : "text-red-400"
            }`}
          >
            {digitalTotal >= 0 ? "↑ Positive" : "↓ Negative"}
          </p>
        )}

        <div className="flex flex-col gap-1 mt-3 pt-3 border-t border-white/5">
          <span className="text-[10px] text-gray-500">
            UPI ₹{fmt(blocks.upi)}
          </span>
          <span className="text-[10px] text-gray-500">
            Cards ₹{fmt(blocks.card)}
          </span>
          <span className="text-[10px] text-gray-500">
            Netbanking ₹{fmt(blocks.netbanking)}
          </span>
          <span className="text-[10px] text-gray-500">
            Razorpay ₹{fmt(blocks.razorpay)}
          </span>
        </div>

        <p className="text-[10px] text-yellow-500/70 mt-2 leading-relaxed">
          ⚠ Razorpay settlements go directly to bank — not reflected in physical cash.
        </p>
      </div>

      <div className="flex flex-col rounded-xl bg-gradient-to-br from-black via-neutral-900 to-black border border-white/10 p-5 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-red-600/5 to-transparent pointer-events-none" />

        <p className="text-[10px] text-gray-500 tracking-widest uppercase font-semibold">
          {view === "paymentin" ? "Net Total (Payment In)" : "Net Total (All)"}
        </p>

        <p
          className={`text-2xl font-black mt-2 ${
            netTotal >= 0 ? "text-white" : "text-red-500"
          }`}
        >
          ₹{fmt(netTotal)}
        </p>

        <p
          className={`text-xs mt-1 font-semibold ${
            netTotal >= 0 ? "text-green-400" : "text-red-400"
          }`}
        >
          {netTotal >= 0 ? "↑ Net Positive" : "↓ Net Negative"}
        </p>

        <div className="flex flex-col gap-1 mt-3 pt-3 border-t border-white/5">
          <span className="text-[10px] text-gray-500">
            Cash ₹{fmt(blocks.cash)}
          </span>
          <span className="text-[10px] text-gray-500">
            UPI ₹{fmt(blocks.upi)}
          </span>
          <span className="text-[10px] text-gray-500">
            Cards ₹{fmt(blocks.card)}
          </span>
          <span className="text-[10px] text-gray-500">
            Netbanking ₹{fmt(blocks.netbanking)}
          </span>
          <span className="text-[10px] text-gray-500">
            Razorpay ₹{fmt(blocks.razorpay)}
          </span>
        </div>
      </div>
    </div>
  );
};

export default function PaymentInPage() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editTarget, setEditTarget]     = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  
  const [admin, setAdmin] = useState(null);
  const [adminLoading, setAdminLoading] = useState(true);

  const [view, setView]     = useState("paymentin");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate]     = useState(today);
  const [method, setMethod]     = useState("all");
  const [source, setSource]     = useState("all");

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
  const isAllowed = isSuperAdmin || (!!admin?.payments?.allow && !!admin?.payments_in?.allow);
  const isReadOnly = !isSuperAdmin && !!admin?.payments_in?.isReadOnly;
  const canEdit = isAllowed && !isReadOnly;
  const lockTitle = isReadOnly ? "Read-only access" : "";

  const load = async () => {
    try {
      const res = await fetchAllTransactions();
      setTransactions(res.data.data || []);
    } catch {
      toast.error("Failed to load transactions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAllowed) load();
  }, [isAllowed]);

  const baseFiltered = useMemo(() => {
    return transactions.filter((t) => {
      const txDate = new Date(t.createdAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      const matchesView   = view === "paymentin" ? t.source === "paymentin" : true;
      const matchesSource = source === "all" || t.source === source;
      const matchesMethod = method === "all" || t.paymentMethod === method;
      return txDate >= fromDate && txDate <= toDate && matchesView && matchesSource && matchesMethod;
    });
  }, [transactions, view, fromDate, toDate, source, method]);

  const allTimeBlocks = useMemo(() => calcStatBlocks(transactions, view), [transactions, view]);
  const filteredBlocks = useMemo(() => {
    const inRange = transactions.filter((t) => {
      const txDate = new Date(t.createdAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      return txDate >= fromDate && txDate <= toDate;
    });
    return calcStatBlocks(inRange, view);
  }, [transactions, view, fromDate, toDate]);

  const exportExcel = () => {
    if (!baseFiltered.length) return toast.error("No data to export");
    const data = baseFiltered.map((t) => ({
      Date: new Date(t.createdAt).toLocaleDateString("en-IN"),
      Source: t.source, Title: t.referenceId?.title || "—",
      Amount: t.amount, Method: t.paymentMethod, Status: t.status,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "PaymentIn");
    XLSX.writeFile(wb, `PaymentIn_${fromDate}_to_${toDate}.xlsx`, { bookType: "xlsx" });
    toast.success("Exported!");
  };

  const confirmDelete = async () => {
    try {
      await api.delete(`/admin/delete/payment/in/${deleteTarget.id}`);
      toast.success("Payment deleted!");
      setDeleteTarget(null);
      load();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to delete payment");
    }
  };

  const filterInputCls =
    "w-full bg-neutral-900 border border-white/10 px-3 py-2.5 rounded-lg text-sm text-white focus:outline-none focus:border-red-600/40 transition-colors";

  if (adminLoading) {
    return <div className="min-h-screen bg-black text-gray-400 p-8">Loading...</div>;
  }

  if (!isAllowed) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center text-center">
        <Lock size={40} className="text-red-600 mb-4" />
        <h2 className="text-lg font-bold text-white mb-1">Access restricted</h2>
        <p className="text-gray-500 text-sm">
          You don't have permission to view Payment In.
          <br />
          <span className="text-xs">Requires both Payments and Payment In access.</span>
        </p>
      </div>
    );
  }

  let si = 1;
  return (
    <div className="min-h-screen bg-black py-4 md:py-8 space-y-6">
      <div className="px-4 md:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">

        <div className="flex flex-col lg:flex-row gap-4 justify-between border border-white/10 bg-gradient-to-br from-black via-neutral-900 to-black p-5 md:p-8 rounded-xl">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-black tracking-widest">
                PAYMENT <span className="text-red-600">IN</span>
              </h1>
              {isReadOnly && (
                <span className="flex items-center gap-1 text-xs font-bold tracking-wide text-yellow-500">
                  <Lock size={12} /> READ ONLY
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-gray-400 mt-2">Track incoming payments & credits</p>
          </div>
          <div className="flex gap-3 h-fit">
            <button onClick={exportExcel}
              className="flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 transition px-4 py-2 text-[11px] font-extrabold rounded-lg text-gray-300">
              <Download size={14} /> EXPORT
            </button>
            {canEdit && (
              <button onClick={() => setShowAddModal(true)}
                className="flex items-center gap-2 bg-red-600 hover:bg-red-700 transition px-4 py-2 text-[11px] font-extrabold rounded-lg text-white">
                <Plus size={14} /> ADD PAYMENT
              </button>
            )}
            {!canEdit && isAllowed && (
              <div className="flex items-center px-4 py-2 border border-yellow-500/30 rounded-lg text-yellow-500 text-[10px] font-bold tracking-widest">
                VIEW ONLY
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-2 border border-white/10 bg-gradient-to-br from-black via-neutral-900 to-black rounded-xl p-3">
          {[{ key: "paymentin", label: "Payment In Only" }, { key: "all", label: "All Transactions" }].map(({ key, label }) => (
            <button key={key} onClick={() => { setView(key); setSource("all"); }}
              className={`flex-1 py-2 rounded-lg text-[11px] font-extrabold transition ${view === key ? "bg-red-600 text-white" : "text-gray-400 hover:bg-white/5"}`}>
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          <SectionLabel>All-Time Totals</SectionLabel>
          <StatRow blocks={allTimeBlocks} view={view} />
        </div>
        <div className="space-y-2">
          <SectionLabel>
            {fromDate === toDate
              ? `Totals for ${new Date(fromDate).toLocaleDateString("en-IN")}`
              : `Totals: ${new Date(fromDate).toLocaleDateString("en-IN")} – ${new Date(toDate).toLocaleDateString("en-IN")}`}
          </SectionLabel>
          <StatRow blocks={filteredBlocks} view={view} />
        </div>
        <div className="border border-white/10 bg-gradient-to-br from-black via-neutral-900 to-black rounded-xl p-4 md:p-6 space-y-4">
          <h3 className="text-xs font-extrabold text-white tracking-widest uppercase">Filters</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-gray-400 font-semibold uppercase">From</label>
              <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className={filterInputCls} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-gray-400 font-semibold uppercase">To</label>
              <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className={filterInputCls} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-gray-400 font-semibold uppercase">Method</label>
              <select value={method} onChange={(e) => setMethod(e.target.value)} className={filterInputCls + " appearance-none cursor-pointer"}>
                <option value="all">All Methods</option>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="netbanking">Netbanking</option>
                <option value="razorpay">Razorpay</option>
              </select>
            </div>
            {view === "all" && (
              <div className="space-y-1.5">
                <label className="text-xs text-gray-400 font-semibold uppercase">Source</label>
                <select value={source} onChange={(e) => setSource(e.target.value)} className={filterInputCls + " appearance-none cursor-pointer"}>
                  {Object.entries(SOURCE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex items-end">
              <button onClick={() => { setFromDate(today); setToDate(today); setMethod("all"); setSource("all"); }}
                className="w-full bg-white/5 hover:bg-white/10 border border-white/10 transition px-4 py-2.5 text-[11px] font-extrabold rounded-lg text-gray-300">
                RESET
              </button>
            </div>
          </div>
        </div>
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <div className="text-center">
              <div className="inline-block w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              <p className="text-gray-400 mt-3 text-sm">Loading…</p>
            </div>
          </div>
        ) : baseFiltered.length === 0 ? (
          <div className="border border-white/10 bg-gradient-to-br from-black via-neutral-900 to-black rounded-xl p-12 text-center">
            <p className="text-gray-500 font-semibold text-sm">NO RECORDS FOUND</p>
            {canEdit && view === "paymentin" && (
              <button onClick={() => setShowAddModal(true)}
                className="mt-4 flex items-center gap-2 mx-auto bg-red-600 hover:bg-red-700 transition px-4 py-2 text-[11px] font-extrabold rounded-lg text-white">
                <Plus size={13} /> ADD YOUR FIRST PAYMENT
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-hidden border border-white/10 bg-gradient-to-br from-black via-neutral-900 to-black rounded-xl">

            <div className="lg:hidden space-y-3 p-4">
              {baseFiltered.map((tx) => {
                const isCredit    = CREDIT_SOURCES.includes(tx.source);
                const isPaymentIn = tx.source === "paymentin";
                return (
                  <div key={tx._id} className="flex flex-col rounded-xl bg-black border border-white/10 p-4 space-y-2">
                    <div className="flex justify-between items-start gap-3">
                      <div className="min-w-0">
                        <p className="text-[10px] text-gray-500 uppercase tracking-widest">
                          {new Date(tx.createdAt).toLocaleDateString("en-IN")}
                        </p>
                        <p className="text-sm font-black text-white uppercase mt-0.5 truncate">
                          {tx.referenceId?.title || SOURCE_LABELS[tx.source] || tx.source}
                        </p>
                        {tx.referenceId?.category && (
                          <p className="text-xs text-gray-500 mt-0.5">{tx.referenceId.category}</p>
                        )}
                      </div>
                      <span className={`text-sm font-black whitespace-nowrap ${isCredit ? "text-green-400" : "text-red-500"}`}>
                        {isCredit ? "+" : "−"}₹{fmt(tx.amount)}
                      </span>
                    </div>
                    <div className="flex gap-4 text-xs text-gray-500">
                      <span className="uppercase">{tx.paymentMethod}</span>
                      <span>•</span>
                      <span className="uppercase">{tx.source}</span>
                    </div>
                    {isPaymentIn && (
                      <div className="flex gap-2 pt-2 border-t border-white/10">
                        {canEdit ? (
                          <>
                            <button
                              onClick={() => setEditTarget(tx)}
                              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-white/10 text-gray-300 text-[10px] font-extrabold hover:bg-white/5 transition"
                            >
                              <Pencil size={11} /> EDIT
                            </button>
                            <button
                              onClick={() => setDeleteTarget({ id: tx.referenceId._id, title: tx.referenceId?.title || "this payment" })}
                              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-red-600/30 text-red-500 text-[10px] font-extrabold hover:bg-red-600/10 transition"
                            >
                              <Trash2 size={11} /> DELETE
                            </button>
                          </>
                        ) : (
                          <div className="w-full text-center py-1.5 text-[10px] text-gray-500 font-semibold uppercase">
                            VIEW ONLY
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-[10px] uppercase text-gray-500 border-b border-white/10 bg-neutral-900 font-extrabold tracking-wider">
                    <th className="p-4 text-left">SI</th>
                    <th className="p-4 text-left">Date</th>
                    <th className="p-4 text-left">Title</th>
                    {view === "all" && <th className="p-4 text-left">Source</th>}
                    <th className="p-4 text-left">Category</th>
                    <th className="p-4 text-right">Amount</th>
                    <th className="p-4 text-left">Method</th>
                    <th className="p-4 text-left">Remarks</th>
                    <th className="p-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {baseFiltered.map((tx) => {
                    const isCredit    = CREDIT_SOURCES.includes(tx.source);
                    const isPaymentIn = tx.source === "paymentin";
                    return (
                      <tr key={tx._id} className="border-b border-white/5 hover:bg-white/[0.02] transition">
                        <td className="p-4 text-gray-500 text-xs">{si++}</td>
                        <td className="p-4 text-gray-300 text-xs whitespace-nowrap">
                          {new Date(tx.createdAt).toLocaleDateString("en-IN")}
                        </td>
                        <td className="p-4 text-white font-semibold text-xs uppercase max-w-[160px] truncate">
                          {tx.referenceId?.title || "—"}
                        </td>
                        {view === "all" && (
                          <td className="p-4 text-gray-400 text-xs uppercase">
                            {SOURCE_LABELS[tx.source] || tx.source}
                          </td>
                        )}
                        <td className="p-4 text-gray-400 text-xs">{tx.referenceId?.category || "—"}</td>
                        <td className="p-4 text-right">
                          <span className={`font-black text-sm ${isCredit ? "text-green-400" : "text-red-500"}`}>
                            {isCredit ? "+" : "−"}₹{fmt(tx.amount)}
                          </span>
                        </td>
                        <td className="p-4 text-gray-300 text-xs uppercase font-semibold">{tx.paymentMethod}</td>
                        <td className="p-4 text-gray-500 text-xs max-w-[200px] truncate">
                          {tx.referenceId?.remarks || "—"}
                        </td>
                        <td className="p-4">
                          {isPaymentIn ? (
                            canEdit ? (
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  onClick={() => setEditTarget(tx)}
                                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/10 text-gray-300 text-[10px] font-extrabold hover:bg-white/5 transition"
                                >
                                  <Pencil size={11} /> EDIT
                                </button>
                                <button
                                  onClick={() => setDeleteTarget({ id: tx.referenceId._id, title: tx.referenceId?.title || "this payment" })}
                                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-600/30 text-red-500 text-[10px] font-extrabold hover:bg-red-600/10 transition"
                                >
                                  <Trash2 size={11} /> DELETE
                                </button>
                              </div>
                            ) : (
                              <span className="text-gray-500 text-xs flex justify-center font-semibold">VIEW ONLY</span>
                            )
                          ) : (
                            <span className="text-gray-600 text-xs flex justify-center">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-white/10 bg-neutral-900/60">
                    <td colSpan={view === "all" ? 5 : 4} className="p-4 text-xs text-gray-500 font-extrabold uppercase tracking-widest">
                      Total ({baseFiltered.length} records)
                    </td>
                    <td className="p-4 text-right font-black text-white">
                      ₹{fmt(baseFiltered.reduce((s, t) => s + (CREDIT_SOURCES.includes(t.source) ? t.amount : -t.amount), 0))}
                    </td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>

      {showAddModal && <AddPaymentModal onClose={() => setShowAddModal(false)} onSuccess={load} />}
      {editTarget   && <EditPaymentModal payment={editTarget} onClose={() => setEditTarget(null)} onSuccess={load} />}
      {deleteTarget && <DeleteWarning target={deleteTarget} onCancel={() => setDeleteTarget(null)} onConfirm={confirmDelete} />}
    </div>
  );
}