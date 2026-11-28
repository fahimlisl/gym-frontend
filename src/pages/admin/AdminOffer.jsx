import { useEffect, useState } from "react";
import api from "../../api/axios.api";
import toast from "react-hot-toast";
import { Trash2, Edit, Power, Lock, Sparkles } from "lucide-react";

export default function AdminOffer() {
  const [offers, setOffers] = useState([]);
  const [coupons, setCoupons] = useState([]);

  const [admin, setAdmin] = useState(null);
  const [adminLoading, setAdminLoading] = useState(true);

  const [form, setForm] = useState({
    title: "",
    description: "",
    discountType: "percentage",
    discountValue: "",
    totalSlots: "",
    maxDiscount: "",
    minAmount: "",
    coupon: "",
    category: "SUBSCRIPTION",
    startDate: "",
    expiryDate: "",
    badgeText: "",
  });
  const [editingId, setEditingId] = useState(null);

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
  const lockTitle = isReadOnly ? "Read-only access" : "";

  const fetchOffers = async () => {
    try {
      const res = await api.get("/admin/offer/fetch/all");
      setOffers(res.data.data || []);
    } catch (err) {
      console.error("Fetch offers error:", err);
      toast.error("Failed to fetch offers");
    }
  };

  const fetchCoupons = async () => {
    try {
      const res = await api.get("/admin/fetchAllCoupons");
      setCoupons(res.data.data || []);
    } catch (err) {
      console.error("Fetch coupons error:", err);
      toast.error("Failed to fetch coupons");
    }
  };

  useEffect(() => {
    if (isAllowed) {
      fetchOffers();
      fetchCoupons();
    }
  }, [isAllowed]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const resetForm = () => {
    setForm({
      title: "",
      description: "",
      discountType: "percentage",
      discountValue: "",
      totalSlots: "",
      maxDiscount: "",
      minAmount: "",
      coupon: "",
      category: "SUBSCRIPTION",
      startDate: "",
      expiryDate: "",
      badgeText: "",
    });
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.title || !form.discountType || !form.discountValue || !form.totalSlots || !form.coupon || !form.category) {
      toast.error("Please fill all required fields");
      return;
    }

    try {
      if (editingId) {
        await api.post(`/admin/offer/edit/${editingId}`, form);
        toast.success("Offer updated");
      } else {
        await api.post("/admin/offer/add", form);
        toast.success("Offer created");
      }

      resetForm();
      fetchOffers();
    } catch (err) {
      toast.error(err.response?.data?.message || "Error");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this offer?")) return;

    try {
      await api.delete(`/admin/offer/delete/${id}`);
      toast.success("Deleted");
      fetchOffers();
    } catch (err) {
      toast.error(err.response?.data?.message || "Delete failed");
    }
  };

  const handleToggle = async (id) => {
    try {
      await api.patch(`/admin/offer/toggle/${id}`);
      toast.success("Status updated");
      fetchOffers();
    } catch (err) {
      toast.error(err.response?.data?.message || "Toggle failed");
    }
  };

  const handleEdit = (offer) => {
    setEditingId(offer._id);

    setForm({
      title: offer.title || "",
      description: offer.description || "",
      discountType: offer.discountType || "percentage",
      discountValue: offer.discountValue || "",
      totalSlots: offer.totalSlots || "",
      maxDiscount: offer.maxDiscount || "",
      minAmount: offer.minAmount || "",
      coupon: offer.coupon || "",
      category: offer.category || "SUBSCRIPTION",
      startDate: offer.startDate ? offer.startDate.slice(0, 10) : "",
      expiryDate: offer.expiryDate ? offer.expiryDate.slice(0, 10) : "",
      badgeText: offer.badgeText || "",
    });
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
        <p className="text-gray-400 text-sm">
          You don't have permission to view offer management.
        </p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 text-white min-h-screen bg-[#0a0a0a]">
      {/* HEADER BANNER */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-black via-neutral-900 to-black border border-red-600/25 p-6 sm:p-8 mb-8">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl sm:text-4xl font-black tracking-widest flex items-center gap-3">
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-red-800">
                  OFFERS
                </span>
              </h1>
              {isReadOnly && (
                <span className="flex items-center gap-1 text-[10px] font-bold tracking-wide text-yellow-500 bg-yellow-500/10 px-3 py-1.5 rounded-full border border-yellow-500/20">
                  <Lock size={12} />
                  READ ONLY
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-gray-400 mt-3 max-w-xl">
              Create and manage offers and coupons for your members.
            </p>
          </div>
        </div>
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-red-600/10 blur-3xl rounded-full" />
      </div>

      <div className="animate-fadeIn space-y-10">
        <fieldset
          disabled={!canEdit}
          className={!canEdit ? "opacity-50 pointer-events-none" : ""}
        >
          <form
            onSubmit={handleSubmit}
            className="bg-white/[0.02] backdrop-blur-sm p-6 sm:p-8 rounded-2xl border border-white/10 shadow-2xl"
          >
            <h2 className="text-lg font-bold mb-6 flex items-center gap-2 text-white/90">
              {editingId ? <Edit size={18} className="text-blue-500"/> : <Sparkles size={18} className="text-red-500"/>}
              {editingId ? "Edit Offer" : "Create New Offer"}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-1">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">Title *</label>
                <input name="title" placeholder="e.g. New Year Sale" value={form.title} onChange={handleChange} className="input" required />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">Coupon Code *</label>
                <select name="coupon" value={form.coupon} onChange={handleChange} className="input" required>
                  <option value="">Select Coupon *</option>
                  {coupons.map((c) => (
                    <option key={c._id} value={c.code}>
                      {c.code} ({c.typeOfCoupon === "percentage" ? `${c.value}%` : `₹${c.value}`})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">Discount Value *</label>
                <input name="discountValue" type="number" placeholder="e.g. 20" value={form.discountValue} onChange={handleChange} className="input" required />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">Total Slots *</label>
                <input name="totalSlots" type="number" placeholder="e.g. 50" value={form.totalSlots} onChange={handleChange} className="input" required />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">Discount Type *</label>
                <select name="discountType" value={form.discountType} onChange={handleChange} className="input" required>
                  <option value="percentage">Percentage (%)</option>
                  <option value="flat">Flat (₹)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">Category *</label>
                <select name="category" value={form.category} onChange={handleChange} className="input" required>
                  <option value="SUBSCRIPTION">Subscription</option>
                  <option value="PT">Personal Training</option>
                  <option value="ADMISSION">Admission</option>
                  <option value="CAFE">Cafe</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">Start Date</label>
                <input name="startDate" type="date" value={form.startDate} onChange={handleChange} className="input" />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">Expiry Date</label>
                <input name="expiryDate" type="date" value={form.expiryDate} onChange={handleChange} className="input" />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">Max Discount (Optional)</label>
                <input name="maxDiscount" type="number" placeholder="e.g. 500" value={form.maxDiscount} onChange={handleChange} className="input" />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">Min Amount (Optional)</label>
                <input name="minAmount" type="number" placeholder="e.g. 2000" value={form.minAmount} onChange={handleChange} className="input" />
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">Badge Text (Optional)</label>
                <input name="badgeText" placeholder="e.g. LIMITED TIME" value={form.badgeText} onChange={handleChange} className="input" />
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] text-gray-400 font-bold tracking-wider uppercase ml-1">Description (Optional)</label>
                <textarea name="description" placeholder="Add internal notes or description..." value={form.description} onChange={handleChange} className="input h-24 resize-none" />
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <button type="submit" title={lockTitle} className="flex-1 bg-red-600 hover:bg-red-700 py-3 rounded-xl font-bold transition shadow-lg shadow-red-900/20">
                {editingId ? "Update Offer" : "Create Offer"}
              </button>
              {editingId && (
                <button type="button" onClick={resetForm} className="px-6 bg-white/10 hover:bg-white/20 py-3 rounded-xl font-bold transition">
                  Cancel
                </button>
              )}
            </div>
          </form>
        </fieldset>

        <div>
          <h2 className="text-sm font-bold text-gray-400 tracking-widest uppercase mb-4 ml-1">Active Offers</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {offers.length === 0 ? (
              <div className="col-span-full p-10 text-center border border-white/10 border-dashed rounded-2xl text-gray-500">
                No offers found. Create one above.
              </div>
            ) : (
              offers.map((offer) => (
                <div key={offer._id} className="group relative p-5 rounded-2xl bg-gradient-to-br from-neutral-900 to-black border border-white/10 hover:border-red-500/30 transition-all duration-300 shadow-xl overflow-hidden flex flex-col">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-red-600/5 blur-2xl rounded-full group-hover:bg-red-600/10 transition-all" />

                  <div className="flex justify-between items-start mb-3 relative z-10">
                    <h3 className="font-black text-lg text-white group-hover:text-red-400 transition-colors">{offer.title}</h3>
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${offer.isActive ? "bg-green-500/10 text-green-400 border-green-500/20" : "bg-gray-500/10 text-gray-400 border-gray-500/20"}`}>
                      {offer.isActive ? "ACTIVE" : "INACTIVE"}
                    </span>
                  </div>

                  <p className="text-gray-400 text-xs mb-4 line-clamp-2 min-h-[32px] relative z-10">
                    {offer.description || "No description provided."}
                  </p>

                  <div className="space-y-2 mb-4 relative z-10 flex-1">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-red-500">🎯</span>
                      <span className="font-bold text-lg text-white">{offer.discountValue}{offer.discountType === "percentage" ? "%" : "₹"}</span>
                      <span className="text-gray-500 text-xs ml-1">OFF</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <span className="opacity-70">🎟️</span> Coupon: <span className="font-mono text-white bg-white/5 px-1.5 py-0.5 rounded">{offer.coupon}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <span className="opacity-70">🎟️</span> Slots: <span className="text-white">{offer.totalSlots}</span>
                    </div>
                    {offer.maxDiscount && (
                      <div className="flex items-center gap-2 text-xs text-gray-400">
                        <span className="opacity-70">📉</span> Max Disc: <span className="text-white">₹{offer.maxDiscount}</span>
                      </div>
                    )}
                    {offer.minAmount && (
                      <div className="flex items-center gap-2 text-xs text-gray-400">
                        <span className="opacity-70">📈</span> Min Amt: <span className="text-white">₹{offer.minAmount}</span>
                      </div>
                    )}
                  </div>

                  {offer.badgeText && (
                    <div className="mb-4 relative z-10">
                      <span className="inline-block text-[10px] font-bold tracking-wider text-yellow-500 bg-yellow-500/10 border border-yellow-500/20 px-2 py-1 rounded">
                        🏷️ {offer.badgeText}
                      </span>
                    </div>
                  )}

                  {(offer.startDate || offer.expiryDate) && (
                    <div className="text-[10px] text-gray-500 mb-4 flex flex-wrap gap-x-4 gap-y-1 relative z-10 border-t border-white/5 pt-3">
                      {offer.startDate && <span>📅 From: {new Date(offer.startDate).toLocaleDateString()}</span>}
                      {offer.expiryDate && <span>📅 To: {new Date(offer.expiryDate).toLocaleDateString()}</span>}
                    </div>
                  )}

                  <div className="flex gap-2 mt-auto pt-4 border-t border-white/5 relative z-10">
                    <button onClick={() => handleEdit(offer)} disabled={!canEdit} title={lockTitle} className="flex-1 flex items-center justify-center gap-2 py-2 bg-blue-600/10 text-blue-400 hover:bg-blue-600/20 rounded-lg transition disabled:opacity-40 disabled:cursor-not-allowed border border-blue-600/20">
                      <Edit size={14} /> Edit
                    </button>
                    <button onClick={() => handleToggle(offer._id)} disabled={!canEdit} title={lockTitle} className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg transition disabled:opacity-40 disabled:cursor-not-allowed border ${offer.isActive ? "bg-yellow-600/10 text-yellow-400 hover:bg-yellow-600/20 border-yellow-600/20" : "bg-green-600/10 text-green-400 hover:bg-green-600/20 border-green-600/20"}`}>
                      <Power size={14} /> {offer.isActive ? "Disable" : "Enable"}
                    </button>
                    <button onClick={() => handleDelete(offer._id)} disabled={!canEdit} title={lockTitle} className="px-3 flex items-center justify-center bg-red-600/10 text-red-500 hover:bg-red-600/20 rounded-lg transition disabled:opacity-40 disabled:cursor-not-allowed border border-red-600/20">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <style>
        {`
          .input {
            background: rgba(0,0,0,0.3);
            border: 1px solid rgba(255,255,255,0.1);
            padding: 12px 14px;
            border-radius: 12px;
            outline: none;
            color: white;
            width: 100%;
            font-size: 14px;
            transition: all 0.2s ease;
          }
          .input:focus {
            border-color: rgba(239, 68, 68, 0.5);
            box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.1);
            background: rgba(0,0,0,0.5);
          }
          .input option {
            background: #1f1f1f;
            color: white;
          }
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