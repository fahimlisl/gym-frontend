import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  UserCog,
  CreditCard,
  Package,
  List,
  TicketPercent,
  BanknoteArrowDown,
  X,
  Dumbbell,
  ChevronDown,
  CalendarCog,
  LogOut,
  KeyRound,
  Layers,
  BadgePercent,
  GitPullRequestCreateArrow,
  ChartBar,
  GitPullRequestDraft,
  QrCode,
  PackageOpen,
  ScanQrCode,
  MessageSquareWarning,
  Megaphone,
  Video
} from "lucide-react";

import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import {
  adminLogout,
  changePasswordRequest,
} from "../../api/auth.api.js";
import { useForm } from "react-hook-form";
import api from "../../api/axios.api.js";

const PERMISSION_MAP = {
  "/admin/members": "members",
  "/admin/trainers": "trainer",
  "/admin/pt/requests": "trainer",
  "/admin/workout-templates": "workout_templates",
  "/admin/supplement/request": "supplement",
  "/admin/check-in/qr": "check_in_qr",
  "/admin/attendance": "attendance",
  "/admin/supplements": "supplement",
  "/admin/supplements/dashboard": "sell_supplement",
  "/admin/coupons": "coupons",
  "/admin/coupons/trainer": "trainer_coupon",
  "/admin/expenses": "expense",
  "/admin/assets": "assets",
  "/admin/plans": "plans",
  "/admin/offers": "offers",
  "/admin/payments": "payments",
  "/admin/cafe/items": "cafe_all_items",
  "/admin/cafe/admins": "cafe_admins",
};

const NESTED_PERMISSION_MAP = {
  "/admin/payments/payments-in": {
    parent: "payments",
    child: "payments_in",
  },

  "/admin/payments/all": {
    parent: "payments",
    child: "all_payments",
  },

  "/admin/payments/cafe": {
    parent: "payments",
    child: "cafe_payments",
  },
};

const mainMenu = [
  {
    label: "Dashboard",
    to: "/admin/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Members",
    to: "/admin/members",
    icon: Users,
  },

  {
    label: "Member Complaints",
    to: "/admin/complaints",
    icon: MessageSquareWarning,
  },

  {
    label: "Trainers",
    to: "/admin/trainers",
    icon: UserCog,
  },
  {
    label: "PT Requests",
    to: "/admin/pt/requests",
    icon: GitPullRequestCreateArrow,
  },
  {
    label: "Workout Template",
    to: "/admin/workout-templates",
    icon: ChartBar,
  },
  {
    label: "Supplement Requests",
    to: "/admin/supplement/request",
    icon: GitPullRequestDraft,
  },
  {
    label: "Check-In QR",
    to: "/admin/check-in/qr",
    icon: QrCode,
  },
  {
    label: "Wp Qr",
    to: "/admin/wp/qr/code",
    icon: ScanQrCode,
  },
];

const attendanceMenu = {
  label: "Attendance",
  icon: CalendarCog,
  base: "/admin/attendance",
  items: [
    {
      label: "Member",
      base: "/admin/attendance/member",
      items: [
        {
          label: "Dashboard",
          to: "/admin/attendance/member/dashboard",
        },
        {
          label: "Today",
          to: "/admin/attendance/member/today",
        },
        {
          label: "Monthly",
          to: "/admin/attendance/member/month",
        },
      ],
    },
    {
      label: "Trainer",
      base: "/admin/attendance/trainer",
      items: [
        {
          label: "Monthly & Today",
          to: "/admin/attendance/trainer/dashboard",
        },
      ],
    },
  ],
};

const paymentsMenuBase = {
  label: "Payments",
  icon: CreditCard,
  base: "/admin/payments",
  items: [
    {
      label: "All Payments",
      to: "/admin/payments/all",
    },
    {
      label: "Payments In",
      to: "/admin/payments/payments-in",
    },
    {
      label: "Cafe Payments",
      to: "/admin/payments/cafe",
    },
  ],
};

const cafeMenu = [
  {
    label: "All Items",
    to: "/admin/cafe/items",
    icon: List,
  },
  {
    label: "Cafe Admins",
    to: "/admin/cafe/admins",
    icon: UserCog,
  },
];

const otherMenu = [
  {
    label: "Supplements",
    to: "/admin/supplements",
    icon: Package,
    end: true,
  },
  {
    label: "Sell Supplements",
    to: "/admin/supplements/dashboard",
    icon: PackageOpen,
  },
  {
    label: "Coupons",
    to: "/admin/coupons",
    icon: TicketPercent,
  },
  {
    label: "Trainer Coupons",
    to: "/admin/coupons/trainer",
    icon: BadgePercent,
  },
  {
    label: "Expenses",
    to: "/admin/expenses",
    icon: BanknoteArrowDown,
  },
  {
    label: "Assets",
    to: "/admin/assets",
    icon: Dumbbell,
  },
];

const superAdminMenu = [
  { label: "AlphaGym Live", to: "/admin/online-pt", icon: Video },
  {
    label: "Admins",
    to: "/admin/admins",
    icon: UserCog,
  },
];

const settings = [
  {
    label: "Plans",
    to: "/admin/plans",
    icon: Layers,
  },
  {
    label: "Offers",
    to: "/admin/offers",
    icon: BadgePercent,
  },
  {
    label: "BroadCast",
    to: "/admin/broadcast",
    icon: Megaphone,
  },
];

export default function Sidebar({ open, onClose }) {
  const [admin, setAdmin] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  const [showChangeModal, setShowChangeModal] =
    useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm();

  useEffect(() => {
    const fetchAdmin = async () => {
      try {
        const { data } = await api.get("/admin/get/me");
        setAdmin(data?.admin ?? null);
      } catch {
        setAdmin(null);
      }
    };

    fetchAdmin();
  }, []);

  const isSuperAdmin = admin?.isSuperAdmin ?? false;

  const hasAccess = (to) => {
    if (isSuperAdmin) return true;

    const nested = NESTED_PERMISSION_MAP[to];

    if (nested) {
      return (
        !!admin?.[nested.parent]?.allow &&
        !!admin?.[nested.child]?.allow
      );
    }

    const module = PERMISSION_MAP[to];

    if (!module) return true;

    return !!admin?.[module]?.allow;
  };

  const visibleMainMenu = mainMenu.filter((item) => {
    if (item.label === "Wp Qr") {
      return isSuperAdmin;
    }

    return hasAccess(item.to);
  });

  const visibleOtherMenu = otherMenu.filter(
    (item) => hasAccess(item.to)
  );

  const visibleSettings = settings.filter(
    (item) => hasAccess(item.to)
  );

  const visibleCafeSection = cafeMenu.filter(
    (item) => hasAccess(item.to)
  );

  const visiblePaymentsItems = paymentsMenuBase.items.filter(
    (item) => hasAccess(item.to)
  );

  const paymentsMenu = {
    ...paymentsMenuBase,
    items: visiblePaymentsItems,
  };

  const showAttendanceGroup = hasAccess(
    attendanceMenu.base
  );

  const showPaymentsGroup =
    hasAccess(paymentsMenuBase.base) &&
    visiblePaymentsItems.length > 0;

  useEffect(() => {
    if (open) {
      onClose?.();
    }
  }, [location.pathname]);

  const handleLogout = async () => {
    try {
      await adminLogout();

      toast.success("Logged out successfully");

      navigate("/login");
    } catch {
      toast.error("Logout failed");
    }
  };

  const handleChangePassword = async (data) => {
    if (data.newPassword !== data.confirmNewPassword) {
      toast.error("Passwords do not match");
      return;
    }

    try {
      await changePasswordRequest(data);

      toast.success("Password changed successfully");

      reset();
      setShowChangeModal(false);
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          "Failed to change password"
      );
    }
  };

  return (
    <>
      <aside
        className={`
          fixed inset-y-0 left-0 z-40
          w-72 h-screen flex flex-col
          border-r border-white/10 bg-black
          transform transition-all duration-300 ease-in-out
          ${
            open
              ? "translate-x-0 opacity-100"
              : "-translate-x-full opacity-0 md:opacity-100"
          }
          md:translate-x-0 md:sticky md:top-0
        `}
      >
        <div className="h-16 flex items-center justify-between px-6 border-b border-white/10">
          <div className="text-xl font-black tracking-widest">
            <span className="inline-flex items-center gap-1">
              <img
                src="https://res.cloudinary.com/dkrwq4wvi/image/upload/v1774033562/gym/y42uwqkvjwvogdewfcx7.png"
                alt="AlphaGym logo"
                className="h-6 w-auto"
              />

              <span>
                <span className="text-red-600">
                  ALPHA
                </span>{" "}
                GYM
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="md:hidden text-gray-400 hover:text-red-500"
          >
            <X />
          </button>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-6 overflow-y-auto">
          <Section title="CORE">
            {visibleMainMenu.map((item) => (
              <SidebarLink
                key={item.to}
                item={item}
                onClose={onClose}
              />
            ))}

            {showAttendanceGroup && (
              <CollapsibleGroup
                config={attendanceMenu}
                onClose={onClose}
              />
            )}

            {showPaymentsGroup && (
              <CollapsibleGroup
                config={paymentsMenu}
                onClose={onClose}
              />
            )}
          </Section>

          {isSuperAdmin && (
            <Section title="SUPER ADMIN">
              {superAdminMenu.map((item) => (
                <SidebarLink
                  key={item.to}
                  item={item}
                  onClose={onClose}
                />
              ))}
            </Section>
          )}

          {visibleCafeSection.length > 0 && (
            <Section title="CAFE">
              {visibleCafeSection.map((item) => (
                <SidebarLink
                  key={item.to}
                  item={item}
                  onClose={onClose}
                />
              ))}
            </Section>
          )}

          {visibleOtherMenu.length > 0 && (
            <Section title="INVENTORY">
              {visibleOtherMenu.map((item) => (
                <SidebarLink
                  key={item.to}
                  item={item}
                  onClose={onClose}
                />
              ))}
            </Section>
          )}

          {visibleSettings.length > 0 && (
            <Section title="SETTINGS">
              {visibleSettings.map((item) => (
                <SidebarLink
                  key={item.to}
                  item={item}
                  onClose={onClose}
                />
              ))}
            </Section>
          )}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-2">
          <button
            type="button"
            onClick={() => setShowChangeModal(true)}
            className="w-full flex items-center gap-3 px-4 py-3
              text-sm font-bold tracking-wide rounded-lg transition
              text-gray-400 hover:text-white hover:bg-white/5"
          >
            <KeyRound size={18} />
            Change Password
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3
              text-sm font-bold tracking-wide rounded-lg transition
              text-red-500 hover:text-white hover:bg-red-600"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      {showChangeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center
            bg-black/80 backdrop-blur-sm
            px-4 sm:px-6 animate-fadeIn"
          onClick={() => setShowChangeModal(false)}
        >
          <div
            className="relative w-full max-w-md max-h-[90vh]
              overflow-y-auto bg-neutral-950
              border border-red-600/30
              shadow-[0_0_60px_rgba(255,0,0,0.25)]
              rounded-2xl transition-all duration-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1 bg-gradient-to-r from-red-700 via-red-500 to-red-700 rounded-t-2xl" />

            <div className="p-5 sm:p-8">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg sm:text-xl font-black tracking-widest text-red-600">
                  CHANGE PASSWORD
                </h2>

                <button
                  type="button"
                  onClick={() => setShowChangeModal(false)}
                  className="text-gray-500 hover:text-white transition text-lg"
                >
                  ✕
                </button>
              </div>

              <form
                onSubmit={handleSubmit(
                  handleChangePassword
                )}
                className="space-y-4"
              >
                <input
                  type="password"
                  placeholder="OLD PASSWORD"
                  {...register("oldPassword", {
                    required: true,
                  })}
                  className="w-full bg-black border border-white/10
                    px-4 py-3 sm:py-3.5
                    text-white text-sm sm:text-base rounded-lg
                    focus:outline-none focus:border-red-500 transition"
                />

                <input
                  type="password"
                  placeholder="NEW PASSWORD"
                  {...register("newPassword", {
                    required: true,
                  })}
                  className="w-full bg-black border border-white/10
                    px-4 py-3 sm:py-3.5
                    text-white text-sm sm:text-base rounded-lg
                    focus:outline-none focus:border-red-500 transition"
                />

                <input
                  type="password"
                  placeholder="CONFIRM NEW PASSWORD"
                  {...register("confirmNewPassword", {
                    required: true,
                  })}
                  className="w-full bg-black border border-white/10
                    px-4 py-3 sm:py-3.5
                    text-white text-sm sm:text-base rounded-lg
                    focus:outline-none focus:border-red-500 transition"
                />

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full mt-4 py-3 sm:py-4
                    font-bold tracking-widest text-sm sm:text-base
                    bg-gradient-to-r from-red-700 via-red-600 to-red-700
                    text-black rounded-lg
                    hover:brightness-110
                    disabled:opacity-50 transition-all duration-200"
                >
                  {isSubmitting
                    ? "UPDATING..."
                    : "UPDATE PASSWORD"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <p className="text-xs text-gray-500 tracking-widest font-bold px-3 mb-2">
        {title}
      </p>

      <div className="space-y-1">
        {children}
      </div>
    </div>
  );
}

function SidebarLink({ item, onClose }) {
  const Icon = item.icon;

  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onClose}
      className={({ isActive }) =>
        `flex items-center gap-3 px-4 py-3
          text-sm font-bold tracking-wide rounded-lg transition
          ${
            isActive
              ? "bg-red-600 text-white shadow-md shadow-red-600/30"
              : "text-gray-400 hover:text-white hover:bg-white/5"
          }`
      }
    >
      <Icon size={18} />
      {item.label}
    </NavLink>
  );
}

function CollapsibleGroup({
  config,
  onClose,
  level = 0,
}) {
  const location = useLocation();

  const isActive = config.base
    ? location.pathname.startsWith(config.base)
    : false;

  const [open, setOpen] = useState(isActive);

  useEffect(() => {
    if (isActive) {
      setOpen(true);
    }
  }, [isActive]);

  const Icon = config.icon;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between px-4 py-3
          text-sm font-bold tracking-wide rounded-lg transition
          ${
            isActive
              ? "bg-red-600 text-white shadow-md shadow-red-600/30"
              : "text-gray-400 hover:text-white hover:bg-white/5"
          }`}
        style={{
          paddingLeft: `${level * 12 + 16}px`,
        }}
      >
        <div className="flex items-center gap-3">
          {Icon && <Icon size={18} />}
          {config.label}
        </div>

        {config.items && (
          <ChevronDown
            size={16}
            className={`transition ${
              open ? "rotate-180" : ""
            }`}
          />
        )}
      </button>

      {open && config.items && (
        <div className="mt-1 space-y-1">
          {config.items.map((item, idx) =>
            item.items ? (
              <CollapsibleGroup
                key={idx}
                config={item}
                onClose={onClose}
                level={level + 1}
              />
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  `block px-4 py-2 text-sm rounded-md transition
                    ${
                      isActive
                        ? "text-red-400 bg-red-500/10"
                        : "text-gray-400 hover:text-white hover:bg-white/5"
                    }`
                }
                style={{
                  paddingLeft: `${
                    (level + 1) * 12 + 16
                  }px`,
                }}
              >
                {item.label}
              </NavLink>
            )
          )}
        </div>
      )}
    </div>
  );
}