import { useEffect, useState, useMemo } from "react";
import toast from "react-hot-toast";
import { Link, useSearchParams } from "react-router-dom";
import { Lock } from "lucide-react";

import MemberCard from "../../components/admin/MemberCard";
import AddMemberModal from "../../components/admin/AddMemberModal";
import { fetchAllMembers } from "../../api/admin.api.js";
import api from "../../api/axios.api.js";

const STORAGE_KEY = "members_filters";

const FILTER_OPTIONS = [
  { value: "all", label: "All Members" },
  { value: "active", label: "Active" },
  { value: "expired", label: "Expired" },
  { value: "withPT", label: "With PT" },
  { value: "withoutPT", label: "Without PT" },
  { value: "expiredWithPT", label: "Expired + PT" },
  { value: "expiredWithoutPT", label: "Expired + No PT" },
  { value: "ptExpired", label: "PT Expired" },
  { value: "upcoming", label: "Upcoming" },
  { value: "upcomingPT", label: "Upcoming PT" },
];

const GENDER_OPTIONS = [
  { value: "all", label: "All Genders" },
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "prefer not to say", label: "Prefer not to say" },
];

export default function Members() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openAdd, setOpenAdd] = useState(false);
  const [activeTab, setActiveTab] = useState("members");

  const [searchParams, setSearchParams] = useSearchParams();

  const [admin, setAdmin] = useState(null);
  const [adminLoading, setAdminLoading] = useState(true);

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
  const isAllowed = isSuperAdmin || !!admin?.members?.allow;
  const isReadOnly = !isSuperAdmin && !!admin?.members?.isReadOnly;
  const canEdit = isAllowed && !isReadOnly;
  const lockTitle = isReadOnly ? "Read-only access" : "";

  useEffect(() => {
    const hasParams =
      searchParams.get("search") ||
      searchParams.get("filter") ||
      searchParams.get("gender");
    if (!hasParams) {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        setSearchParams(new URLSearchParams(saved), { replace: true });
      }
    }
  }, []);

  const search = searchParams.get("search") || "";
  const filter = searchParams.get("filter") || "all";
  const gender = searchParams.get("gender") || "all";

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, searchParams.toString());
  }, [searchParams]);

  const getLatestSubscription = (user) => {
    const subs = user?.subscription?.subscription;
    if (!Array.isArray(subs) || subs.length === 0) return null;
    return [...subs].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    )[0];
  };

  const getLatestStatus = (user) => {
    const latest = getLatestSubscription(user);
    return latest?.status || "none";
  };

  const getDaysExpired = (user) => {
    const latestSubscription = getLatestSubscription(user);
    if (!latestSubscription || latestSubscription.status !== "expired") return null;
    const diff = Date.now() - new Date(latestSubscription.endDate).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  };


  const getLatestPTSubscription = (user) => {
    const ptSubs = user?.personalTraning?.subscription;
    if (!Array.isArray(ptSubs) || ptSubs.length === 0) return null;
    return ptSubs[ptSubs.length - 1];
  };

  const getLatestPTStatus = (user) => {
    return getLatestPTSubscription(user)?.status || "none";
  };

  const getDaysUntil = (endDate) => {
    if (!endDate) return null;
    const diff = new Date(endDate).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const getPTDaysExpired = (user) => {
    const latestPT = getLatestPTSubscription(user);
    if (!latestPT || latestPT.status !== "expired" || !latestPT.endDate) return null;
    const diff = Date.now() - new Date(latestPT.endDate).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  };

  const isMembershipExpiringSoon = (user) => {
    const latest = getLatestSubscription(user);
    if (!latest || latest.status !== "active") return false;
    const daysLeft = getDaysUntil(latest?.endDate);
    return daysLeft !== null && daysLeft >= 0 && daysLeft <= 3;
  };

  const isPTExpiringSoon = (user) => {
    const latestPT = getLatestPTSubscription(user);
    if (!latestPT || latestPT?.status !== "active") return false;
    const daysLeft = getDaysUntil(latestPT?.endDate);
    return daysLeft !== null && daysLeft >= 0 && daysLeft <= 3;
  };

  const loadMembers = async () => {
    try {
      setLoading(true);
      const res = await fetchAllMembers();
      setUsers(res.data.data || []);
    } catch {
      toast.error("Failed to fetch members");
    } finally {
      setLoading(false);
    }
  };

  const handleArchiveToggle = (userId, isArchived) => {
    setUsers((prev) =>
      prev.map((u) => (u._id === userId ? { ...u, isArchived } : u))
    );
  };

  const ptAlerts = useMemo(() => {
    return users
      .filter((u) => {
        if (u?.isArchived) return false;
        const ptSubs = u?.personalTraning?.subscription;
        const latestPT = ptSubs?.[ptSubs.length - 1];
        const isPTActive = latestPT?.status === "active";
        if (!isPTActive) return false;
        return !u?.diet || !u?.workout;
      })
      .map((u) => {
        const missing = [];
        if (!u?.diet) missing.push("diet");
        if (!u?.workout) missing.push("workout");
        return { id: u._id, name: u.username, missing };
      });
  }, [users]);

  useEffect(() => {
    if (isAllowed) loadMembers();
  }, [isAllowed]);

  const sortMembers = (members) => {
    return [...members].sort((a, b) => {
      const statusA = getLatestStatus(a);
      const statusB = getLatestStatus(b);

      const subA = getLatestSubscription(a);
      const subB = getLatestSubscription(b);

      const ptA = getLatestPTStatus(a);
      const ptB = getLatestPTStatus(b);

      const daysExpiredA = getDaysExpired(a) || 0;
      const daysExpiredB = getDaysExpired(b) || 0;

      const ptDaysExpiredA = getPTDaysExpired(a) || 0;
      const ptDaysExpiredB = getPTDaysExpired(b) || 0;

      const dateA = subA?.createdAt ? new Date(subA.createdAt) : new Date(a.createdAt || 0);
      const dateB = subB?.createdAt ? new Date(subB.createdAt) : new Date(b.createdAt || 0);

      const getPriority = (user, memberStatus, ptStatus) => {
        if (memberStatus === "expired") return 1;
        if (ptStatus === "expired") return 2;
        if (isMembershipExpiringSoon(user)) return 3;
        if (isPTExpiringSoon(user)) return 4;
        return 5; // Active or none
      };

      const priorityA = getPriority(a, statusA, ptA);
      const priorityB = getPriority(b, statusB, ptB);

      if (priorityA !== priorityB) return priorityA - priorityB;

      if (priorityA === 1) {
        if (daysExpiredA !== daysExpiredB) {
          return daysExpiredB - daysExpiredA;
        }
      }

      if (priorityA === 2) {
        if (ptDaysExpiredA !== ptDaysExpiredB) {
          return ptDaysExpiredB - ptDaysExpiredA;
        }
      }

      if (priorityA === 3) {
        const daysLeftA = getDaysUntil(subA?.endDate) || 999;
        const daysLeftB = getDaysUntil(subB?.endDate) || 999;
        if (daysLeftA !== daysLeftB) {
          return daysLeftA - daysLeftB;
        }
      }

      if (priorityA === 4) {
        const ptDaysLeftA = getDaysUntil(getLatestPTSubscription(a)?.endDate) || 999;
        const ptDaysLeftB = getDaysUntil(getLatestPTSubscription(b)?.endDate) || 999;
        if (ptDaysLeftA !== ptDaysLeftB) {
          return ptDaysLeftA - ptDaysLeftB;
        }
      }

      return dateB - dateA;
    });
  };

  const filteredUsers = useMemo(() => {
    let filtered = users.filter((u) => {
      if (!u) return false;
      const status = getLatestStatus(u);
      const ptSubscriptions = u?.personalTraning?.subscription;
      const latestPT = ptSubscriptions?.[ptSubscriptions.length - 1];
      const hasPT = latestPT?.status === "active";
      const ptStatus = latestPT?.status || "none";
      const searchLower = search.toLowerCase().trim();
      let matchesSearch = true;
      if (searchLower) {
        const nameMatch = u.username?.toLowerCase().includes(searchLower) || false;
        const phoneNumberStr = u.phoneNumber ? String(u.phoneNumber) : "";
        const phoneMatch = phoneNumberStr.toLowerCase().includes(searchLower) || false;
        matchesSearch = nameMatch || phoneMatch;
      }
      let matchesFilter = true;
      switch (filter) {
        case "expired": matchesFilter = status === "expired"; break;
        case "active": matchesFilter = status === "active"; break;
        case "withPT": matchesFilter = hasPT === true; break;
        case "withoutPT": matchesFilter = !hasPT; break;
        case "expiredWithPT": matchesFilter = status === "expired" && hasPT; break;
        case "expiredWithoutPT": matchesFilter = status === "expired" && !hasPT; break;
        case "ptExpired": matchesFilter = ptStatus === "expired"; break;
        case "upcoming": matchesFilter = status === "upcoming"; break;
        case "upcomingPT": matchesFilter = ptStatus === "upcoming"; break;
        default: matchesFilter = true;
      }
      const matchesGender =
        gender === "all" || (u.gender || "").toLowerCase() === gender;
      return matchesSearch && matchesFilter && matchesGender;
    });
    return sortMembers(filtered);
  }, [users, search, filter, gender]);

  const { activeMembers, archivedMembers } = useMemo(() => {
    const isSearching = search.trim().length > 0;
    const active = [];
    const archived = [];

    filteredUsers.forEach((u) => {
      if (u?.isArchived) {
        archived.push(u);
        if (isSearching) {
          active.push(u);
        }
      } else {
        active.push(u);
      }
    });

    return { activeMembers: active, archivedMembers: archived };
  }, [filteredUsers, search]);
  const liveUsers = useMemo(() => users.filter((u) => !u?.isArchived), [users]);

  const getDisplayMembers = () => {
    return activeTab === "members" ? activeMembers : archivedMembers;
  };

  const exportToCSV = () => {
    const isExpiredView = filter === "expired" || filter === "expiredWithPT" || filter === "expiredWithoutPT";

    const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "-");

    const headers = [
      "Name",
      "Phone Number",
      "Membership Status",
      isExpiredView ? "Days Expired" : "Expiring In (days)",
      "Membership From",
      "Membership To",
      "Membership Expired Date",
      "Membership Amount",
      "PT Status",
      "PT Days Info",
      "PT From",
      "PT To",
      "PT Expired Date",
      "PT Amount",
    ];

    const rows = getDisplayMembers().map((u) => {
      const status = getLatestStatus(u);
      const daysExpired = getDaysExpired(u);
      const latestSub = getLatestSubscription(u);
      const daysLeft = latestSub?.endDate ? getDaysUntil(latestSub.endDate) : null;

      let dayColumnValue = "-";
      if (isExpiredView) {
        dayColumnValue = daysExpired !== null ? daysExpired : "-";
      } else {
        if (status === "active" && daysLeft !== null) {
          dayColumnValue = daysLeft >= 0 ? daysLeft : "Expired";
        } else if (status === "expired") {
          dayColumnValue = daysExpired !== null ? `Expired (${daysExpired}d ago)` : "Expired";
        } else {
          dayColumnValue = "-";
        }
      }

      const membershipFrom = fmtDate(latestSub?.startDate);
      const membershipTo = fmtDate(latestSub?.endDate);
      const membershipExpiredDate = status === "expired" ? fmtDate(latestSub?.endDate) : "-";
      const membershipAmount = latestSub?.finalAmount != null ? latestSub.finalAmount : "-";

      const ptStatus = getLatestPTStatus(u);
      const latestPT = getLatestPTSubscription(u);
      const ptDaysLeft = latestPT?.endDate ? getDaysUntil(latestPT.endDate) : null;
      const ptDaysExpired = getPTDaysExpired(u);

      let ptDaysInfo = "-";
      if (ptStatus === "active" && ptDaysLeft !== null) {
        ptDaysInfo = ptDaysLeft >= 0 ? `${ptDaysLeft} days left` : "Expired";
      } else if (ptStatus === "expired") {
        ptDaysInfo = ptDaysExpired !== null ? `${ptDaysExpired} days ago` : "Expired";
      } else {
        ptDaysInfo = "-";
      }

      const ptFrom = fmtDate(latestPT?.startDate);
      const ptTo = fmtDate(latestPT?.endDate);
      const ptExpiredDate = ptStatus === "expired" ? fmtDate(latestPT?.endDate) : "-";
      const ptAmount = latestPT?.finalPrice != null ? latestPT.finalPrice : "-";

      return [
        u.username || "-",
        u.phoneNumber || "-",
        status,
        dayColumnValue,
        membershipFrom,
        membershipTo,
        membershipExpiredDate,
        membershipAmount,
        ptStatus,
        ptDaysInfo,
        ptFrom,
        ptTo,
        ptExpiredDate,
        ptAmount,
      ];
    });

    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const tabLabel = activeTab === "members" ? "members" : "archived-members";
    link.setAttribute("download", `${tabLabel}_${filter}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (adminLoading) {
    return <div className="text-gray-500 tracking-widest p-6">LOADING...</div>;
  }

  if (!isAllowed) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] text-center">
        <Lock size={40} className="text-red-600 mb-4" />
        <h2 className="text-lg font-bold mb-1">Access restricted</h2>
        <p className="text-gray-500 text-sm">
          You don't have permission to view member management.
        </p>
      </div>
    );
  }

  const activeCount = liveUsers.filter(
    (u) => getLatestStatus(u) === "active"
  ).length;

  const upcomingCount = liveUsers.filter(
    (u) => getLatestStatus(u) === "upcoming"
  ).length;

  const activeUpcomingCount = activeCount + upcomingCount;

  const displayMembers = getDisplayMembers();

  const isFilterApplied = filter !== "all" || gender !== "all";

  const appliedFilterLabels = [
    filter !== "all" ? FILTER_OPTIONS.find((o) => o.value === filter)?.label ?? filter : null,
    gender !== "all" ? GENDER_OPTIONS.find((o) => o.value === gender)?.label ?? gender : null,
  ].filter(Boolean);

  const genderCounts = displayMembers.reduce(
    (acc, u) => {
      const g = (u?.gender || "").toLowerCase();
      if (g === "male") acc.male += 1;
      else if (g === "female") acc.female += 1;
      else acc.other += 1;
      return acc;
    },
    { male: 0, female: 0, other: 0 }
  );

  return (
    <>
      <div className="space-y-10">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-black via-neutral-900 to-black border border-red-600/25 p-6 sm:p-8">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl sm:text-4xl font-black tracking-widest">MEMBERS</h1>
                {isReadOnly && (
                  <span className="flex items-center gap-1 text-xs font-bold tracking-wide text-yellow-500 bg-yellow-500/10 px-3 py-1.5 rounded-full">
                    <Lock size={12} />
                    READ ONLY
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-gray-400 mt-3 max-w-xl">
                Manage gym members, memberships and personal training from a single control panel.
              </p>
            </div>
            <button
              onClick={() => setOpenAdd(true)}
              disabled={!canEdit}
              title={lockTitle}
              className="bg-red-600 hover:bg-red-700 px-6 sm:px-10 py-3 sm:py-4 text-[10px] sm:text-xs font-extrabold tracking-widest shadow-[0_0_40px_rgba(239,68,68,0.35)] disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
            >
              ADD MEMBER
            </button>
          </div>
          <div className="absolute -top-24 -right-24 w-96 h-96 bg-red-600/10 blur-3xl rounded-full" />
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-2 border-b border-white/10">
          <button
            onClick={() => setActiveTab("members")}
            className={`px-6 py-3 text-xs font-black tracking-widest transition-all relative ${
              activeTab === "members"
                ? "text-red-500"
                : "text-gray-400 hover:text-white"
            }`}
          >
            MEMBERS
            {activeTab === "members" && (
              <span className="absolute bottom-0 left-0 w-full h-0.5 bg-red-500" />
            )}
            <span className="ml-2 px-1.5 py-0.5 text-[10px] bg-white/10 rounded-full">
              {activeMembers.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab("archived")}
            className={`px-6 py-3 text-xs font-black tracking-widest transition-all relative ${
              activeTab === "archived"
                ? "text-red-500"
                : "text-gray-400 hover:text-white"
            }`}
          >
            ARCHIVED
            {activeTab === "archived" && (
              <span className="absolute bottom-0 left-0 w-full h-0.5 bg-red-500" />
            )}
            <span className="ml-2 px-1.5 py-0.5 text-[10px] bg-white/10 rounded-full">
              {archivedMembers.length}
            </span>
          </button>
        </div>

        {search.trim().length > 0 && activeTab === "members" && (
          <div className="text-xs text-gray-400 bg-white/5 px-3 py-2 rounded-lg">
            🔍 Showing search results for "{search}" (including archived members)
          </div>
        )}

        {ptAlerts.length > 0 && activeTab === "members" && search.trim().length === 0 && (
          <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4 space-y-2">
            <div className="flex items-center gap-2 mb-1">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-yellow-400 shrink-0">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
              <p className="text-yellow-400 text-xs font-black tracking-widest">
                ACTION REQUIRED — {ptAlerts.length} PT {ptAlerts.length === 1 ? "MEMBER" : "MEMBERS"} PENDING
              </p>
            </div>
            <div className="space-y-1.5">
              {ptAlerts.map((alert) => (
                <div key={alert.id} className="flex items-center justify-between bg-yellow-500/[0.06] border border-yellow-500/20 rounded-lg px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="text-white text-xs font-bold">{alert.name}</span>
                    <span className="text-yellow-400/70 text-[10px]">— {alert.missing.join(" & ")} not provided</span>
                  </div>
                  <Link to={`/admin/members/${alert.id}`} className="text-[10px] font-black tracking-widest text-yellow-400 hover:text-white border border-yellow-500/30 hover:bg-yellow-500/20 px-2.5 py-1 rounded-md transition">
                    ASSIGN →
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-4">
          <input
            type="text"
            placeholder="Search by name or phone number..."
            value={search}
            onChange={(e) => {
              setSearchParams((prev) => {
                const p = new URLSearchParams(prev);
                e.target.value ? p.set("search", e.target.value) : p.delete("search");
                return p;
              }, { replace: true });
            }}
            className="flex-1 bg-black border border-white/10 px-4 py-3 text-sm text-white rounded-lg focus:outline-none focus:border-red-500 transition"
          />
          <select
            value={filter}
            onChange={(e) => {
              setSearchParams((prev) => {
                const p = new URLSearchParams(prev);
                e.target.value === "all" ? p.delete("filter") : p.set("filter", e.target.value);
                return p;
              }, { replace: false });
            }}
            className="bg-black border border-white/10 px-4 py-3 text-sm text-white rounded-lg focus:outline-none focus:border-red-500 transition"
          >
            {FILTER_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select
            value={gender}
            onChange={(e) => {
              setSearchParams((prev) => {
                const p = new URLSearchParams(prev);
                e.target.value === "all" ? p.delete("gender") : p.set("gender", e.target.value);
                return p;
              }, { replace: false });
            }}
            className="bg-black border border-white/10 px-4 py-3 text-sm text-white rounded-lg focus:outline-none focus:border-red-500 transition"
          >
            {GENDER_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <button
            onClick={exportToCSV}
            disabled={getDisplayMembers().length === 0}
            className="bg-white/5 hover:bg-white/10 border border-white/10 px-6 py-3 text-xs font-extrabold tracking-widest text-white rounded-lg transition disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
          >
            EXPORT CSV
          </button>
        </div>

        {isFilterApplied && (
          <div className="rounded-xl border border-red-600/25 bg-gradient-to-r from-black via-neutral-900 to-black p-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="text-[10px] sm:text-[11px] tracking-widest text-gray-400">
              FILTER:{" "}
              <span className="text-white font-bold">{appliedFilterLabels.join(" · ")}</span>
            </p>
            <div className="flex flex-wrap gap-3 sm:ml-auto">
              <CountChip label="TOTAL" value={displayMembers.length} />
              <CountChip label="MALE" value={genderCounts.male} tone="male" />
              <CountChip label="FEMALE" value={genderCounts.female} tone="female" />
              {genderCounts.other > 0 && <CountChip label="OTHER" value={genderCounts.other} />}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 sm:gap-6">
          <StatBox label="TOTAL MEMBERS" value={liveUsers.length} />
          <StatBox label="WITH PT" value={liveUsers.filter((u) => u.personalTraning?.subscription?.length > 0).length} />
          <StatBox label="WITHOUT PT" value={liveUsers.filter((u) => !u.personalTraning?.subscription?.length).length} />
          <StatBox
            label="ACTIVE + UPCOMING"
            value={
              <>
                <span>{activeUpcomingCount}</span>
                <p className="text-xs text-gray-500 font-normal mt-1">
                  {upcomingCount} upcoming · {activeCount} active
                </p>
              </>
            }
          />
          <StatBox label="EXPIRED" value={liveUsers.filter((u) => getLatestStatus(u) === "expired").length} />
        </div>

        {loading && <div className="text-gray-500 tracking-widest">LOADING MEMBERS...</div>}

        {!loading && displayMembers.length === 0 && (
          <div className="rounded-xl border border-white/10 bg-neutral-900/40 p-10 text-center text-gray-500">
            NO {activeTab === "members" ? "MEMBERS" : "ARCHIVED MEMBERS"} FOUND
          </div>
        )}

        {!loading && displayMembers.length > 0 && (
          <div className="space-y-4">
            {displayMembers.map((u) => (
              <MemberCard
                key={u._id}
                user={u}
                latestStatus={getLatestStatus(u)}
                daysExpired={getDaysExpired(u)}
                membershipExpiringSoon={isMembershipExpiringSoon(u)}
                ptExpiringSoon={isPTExpiringSoon(u)}
                canEdit={canEdit}
                onArchiveToggle={handleArchiveToggle}
              />
            ))}
          </div>
        )}
      </div>

      {openAdd && (
        <AddMemberModal onClose={() => setOpenAdd(false)} onSuccess={loadMembers} />
      )}
    </>
  );
}

function StatBox({ label, value }) {
  return (
    <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-black via-neutral-900 to-black border border-white/10 p-4 sm:p-5">
      <p className="text-[10px] sm:text-[11px] text-gray-400 tracking-widest">{label}</p>
      <div className="text-xl sm:text-3xl font-black mt-2 sm:mt-3">{value}</div>
      <div className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-red-600/40 to-transparent" />
    </div>
  );
}

function CountChip({ label, value, tone = "default" }) {
  const tones = {
    default: "text-white border-white/15",
    male: "text-blue-400 border-blue-500/30",
    female: "text-pink-400 border-pink-500/30",
  };

  return (
    <div
      className={`flex items-baseline gap-2 rounded-lg border bg-black/40 px-3 py-1.5 ${tones[tone]}`}
    >
      <span className="text-lg sm:text-xl font-black leading-none">{value}</span>
      <span className="text-[10px] font-bold tracking-widest text-gray-400">{label}</span>
    </div>
  );
}