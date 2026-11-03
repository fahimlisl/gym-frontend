import { useCallback, useEffect, useMemo, useState } from "react";
import {
  X,
  Loader,
  ArrowLeft,
  Check,
} from "lucide-react";
import toast from "react-hot-toast";
import { fetchAllTrainers } from "../../api/admin.api.js";
import api from "../../api/axios.api.js";

const PREMIUM_TRAINER_ID = "69eccd38d66c81dbf39edef1";

const getTrainerId = (trainer) => {
  if (!trainer) return "";
  return typeof trainer === "string" ? trainer : trainer._id || "";
};

const formatDate = (date) => {
  if (!date) return "—";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default function ChangeTrainerModal({
  userId,
  onClose,
  onSuccess,
}) {
  const [plans, setPlans] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [selectedTrainerId, setSelectedTrainerId] = useState("");

  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);

  // Fetch all PT plans and available trainers.
  const loadData = useCallback(async (showLoader = true) => {
    if (!userId) {
      setInitialLoading(false);
      toast.error("Member ID is missing.");
      return;
    }

    if (showLoader) {
      setInitialLoading(true);
    }

    try {
      const [plansResponse, trainersResponse] = await Promise.all([
        api.get(
          `/admin/personal-training/member/${userId}/plans`
        ),
        fetchAllTrainers(),
      ]);

      const bill = plansResponse?.data?.data;

      setPlans(
        Array.isArray(bill?.subscription)
          ? bill.subscription
          : []
      );

      setTrainers(
        Array.isArray(trainersResponse?.data?.data)
          ? trainersResponse.data.data
          : []
      );

    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
        "Failed to load PT plans."
      );
    } finally {
      setInitialLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    loadData();

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [loadData]);

  const selectedPlan = useMemo(() => {
    return (
      plans.find((plan) => plan._id === selectedPlanId) || null
    );
  }, [plans, selectedPlanId]);

  const selectedPlanTrainerId = selectedPlan
    ? getTrainerId(selectedPlan.trainer)
    : "";

  const availableTrainers = trainers.filter(
    (trainer) => trainer._id !== selectedPlanTrainerId
  );

  const handleOpenTrainerSelection = (plan) => {
    if (plan.status?.toLowerCase() === "expired") {
      toast.error("Expired PT plans cannot be changed.");
      return;
    }

    setSelectedPlanId(plan._id);
    setSelectedTrainerId("");
  };

  const handleSubmit = async () => {
    if (!selectedPlan?._id) {
      toast.error("Please select a PT plan.");
      return;
    }

    if (!selectedTrainerId) {
      toast.error("Please select a trainer.");
      return;
    }

    try {
      setLoading(true);

      await api.patch(
        `/admin/personal-training/change/trainer/${userId}/${selectedPlan._id}/${selectedTrainerId}`
      );

      toast.success("Trainer changed successfully!");

      setSelectedPlanId(null);
      setSelectedTrainerId("");

      await loadData(false);

      onSuccess?.();

    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
        "Failed to change trainer."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center
                 bg-black/70 backdrop-blur-sm px-4 py-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl max-h-[90vh]
                   flex flex-col
                   bg-gradient-to-br from-black via-neutral-900 to-black
                   border border-white/10 rounded-2xl
                   shadow-2xl shadow-black/60 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >

        {/* HEADER */}
        <div className="flex items-center justify-between
                        px-6 py-5 border-b border-white/10">

          <div>
            <h2 className="text-lg font-black tracking-widest text-white">
              CHANGE TRAINER
            </h2>

            <p className="text-xs text-gray-500 mt-1 tracking-wide">
              {selectedPlan
                ? `Select a trainer for ${selectedPlan.plan?.toUpperCase()}`
                : "Select the PT subscription you want to modify"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-red-500 transition"
          >
            <X size={21} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto">

          {initialLoading ? (
            <div className="flex justify-center py-16">
              <Loader className="w-8 h-8 text-red-500 animate-spin" />
            </div>
          ) : plans.length === 0 ? (
            <div className="text-center py-14">
              <p className="text-gray-400 text-sm tracking-widest">
                NO PT PLANS FOUND
              </p>
            </div>
          ) : selectedPlan ? (

            <div className="space-y-5">

              <button
                type="button"
                onClick={() => {
                  setSelectedPlanId(null);
                  setSelectedTrainerId("");
                }}
                className="flex items-center gap-2 text-xs
                           text-gray-400 hover:text-white transition"
              >
                <ArrowLeft size={16} />
                BACK TO PT PLANS
              </button>

              <div className="p-4 rounded-xl border border-red-600/30
                              bg-red-600/5">

                <p className="text-[10px] tracking-widest text-gray-500">
                  SELECTED PT PLAN
                </p>

                <p className="text-white font-black tracking-wide mt-1">
                  {selectedPlan.plan?.toUpperCase()}
                </p>

                <p className="text-xs text-gray-400 mt-2">
                  {formatDate(selectedPlan.startDate)}
                  {" → "}
                  {formatDate(selectedPlan.endDate)}
                </p>
              </div>

              <div className="space-y-3">

                <p className="text-xs font-bold tracking-widest text-gray-400">
                  AVAILABLE TRAINERS
                </p>

                {availableTrainers.length === 0 ? (
                  <p className="text-center text-gray-500 text-sm py-10">
                    NO OTHER TRAINERS AVAILABLE
                  </p>
                ) : (
                  availableTrainers.map((trainer) => {
                    const isPremiumTrainer =
                      trainer._id === PREMIUM_TRAINER_ID;

                    const isSelected =
                      selectedTrainerId === trainer._id;

                    return (
                      <button
                        type="button"
                        key={trainer._id}
                        onClick={() =>
                          setSelectedTrainerId(trainer._id)
                        }
                        className={`relative w-full flex items-center gap-4
                                    text-left p-4 rounded-xl border-2
                                    transition-all overflow-hidden
                          ${
                            isSelected
                              ? "border-red-600 bg-red-600/10"
                              : "border-white/10 bg-white/[0.02] hover:border-white/30"
                          }
                          ${
                            isPremiumTrainer
                              ? "border-yellow-500/30"
                              : ""
                          }`}
                      >

                        {isPremiumTrainer && (
                          <div className="absolute top-0 right-0
                                          bg-gradient-to-r from-yellow-600 to-yellow-500
                                          text-black text-[9px] font-black
                                          px-2 py-1 rounded-bl-lg">
                            PREMIUM ⭐
                          </div>
                        )}

                        {trainer.avatar?.url ? (
                          <img
                            src={trainer.avatar.url}
                            alt={trainer.fullName}
                            className={`w-12 h-12 rounded-full object-cover
                                        border-2 flex-shrink-0
                              ${
                                isPremiumTrainer
                                  ? "border-yellow-500"
                                  : "border-red-600/40"
                              }`}
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-full
                                          bg-neutral-800 border border-white/10
                                          flex items-center justify-center
                                          text-white font-bold">
                            {trainer.fullName?.charAt(0)?.toUpperCase() || "T"}
                          </div>
                        )}

                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-extrabold text-white truncate">
                            {trainer.fullName?.toUpperCase()}
                          </p>

                          <p className="text-xs text-gray-400 mt-1">
                            {trainer.experience
                              ? `${trainer.experience} years experience`
                              : "Trainer"}
                          </p>

                          <p className="text-xs text-gray-500 mt-1">
                            {trainer.students?.length || 0} students
                          </p>
                        </div>

                        {isSelected && (
                          <Check
                            size={21}
                            className="text-red-500 flex-shrink-0"
                          />
                        )}

                      </button>
                    );
                  })
                )}
              </div>

              <div className="flex gap-3 pt-4 border-t border-white/10">

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlanId(null);
                    setSelectedTrainerId("");
                  }}
                  disabled={loading}
                  className="flex-1 border border-white/20
                             text-white/60 px-5 py-3
                             text-xs font-extrabold tracking-widest
                             rounded-lg hover:text-white transition"
                >
                  BACK
                </button>

                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={loading || !selectedTrainerId}
                  className="flex-[2] bg-red-600 hover:bg-red-700
                             text-white px-5 py-3
                             text-xs font-extrabold tracking-widest
                             rounded-lg disabled:opacity-40
                             transition flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <Loader size={16} className="animate-spin" />
                      CHANGING...
                    </>
                  ) : (
                    "CONFIRM CHANGE"
                  )}
                </button>

              </div>
            </div>

          ) : (

            /* ALL PT PLANS SCREEN */
            <div className="space-y-4">

              {plans.map((plan, index) => {
                const trainer =
                  plan.trainer && typeof plan.trainer === "object"
                    ? plan.trainer
                    : null;

                const trainerId = getTrainerId(plan.trainer);

                const status = (
                  plan.status || "active"
                ).toLowerCase();

                const isExpired = status === "expired";

                const statusStyle =
                  status === "active"
                    ? "text-green-400 bg-green-500/10 border-green-500/30"
                    : status === "upcoming"
                    ? "text-yellow-400 bg-yellow-500/10 border-yellow-500/30"
                    : status === "paused"
                    ? "text-orange-400 bg-orange-500/10 border-orange-500/30"
                    : "text-red-400 bg-red-500/10 border-red-500/30";

                return (
                  <div
                    key={plan._id || index}
                    className="border border-white/10 bg-white/[0.02]
                               rounded-xl p-5 space-y-4"
                  >

                    {/* PLAN HEADER */}
                    <div className="flex items-start justify-between gap-3">

                      <div>
                        <p className="text-[10px] tracking-widest text-gray-500">
                          PT SUBSCRIPTION #{index + 1}
                        </p>

                        <h3 className="text-white font-black text-base mt-1">
                          {plan.plan?.replace("-", " ").toUpperCase()}
                        </h3>
                      </div>

                      <span
                        className={`text-[9px] font-black tracking-widest
                                    px-3 py-1.5 rounded-full border
                                    ${statusStyle}`}
                      >
                        {status.toUpperCase()}
                      </span>

                    </div>

                    {/* PLAN DETAILS */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">

                      <Info
                        label="START DATE"
                        value={formatDate(plan.startDate)}
                      />

                      <Info
                        label="END DATE"
                        value={formatDate(plan.endDate)}
                      />

                      <Info
                        label="PRICE"
                        value={`₹${plan.finalPrice ?? plan.basePrice ?? 0}`}
                      />

                      <Info
                        label="PAYMENT"
                        value={plan.paymentMethod?.toUpperCase()}
                      />

                    </div>

                    {/* CURRENT TRAINER */}
                    <div className="flex items-center justify-between
                                    gap-3 border-t border-white/10 pt-4">

                      <div className="flex items-center gap-3 min-w-0">

                        {trainer?.avatar?.url ? (
                          <img
                            src={trainer.avatar.url}
                            alt={trainer.fullName}
                            className="w-11 h-11 rounded-full
                                       object-cover border-2 border-red-600/40"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full
                                          bg-neutral-800 border border-white/10
                                          flex items-center justify-center
                                          text-white font-bold">
                            {trainer?.fullName?.charAt(0)?.toUpperCase() || "?"}
                          </div>
                        )}

                        <div className="min-w-0">
                          <p className="text-[9px] tracking-widest text-gray-500">
                            ASSIGNED TRAINER
                          </p>

                          <p className="text-sm font-bold text-white truncate mt-1">
                            {trainer?.fullName?.toUpperCase() ||
                              (trainerId
                                ? "TRAINER NOT FOUND"
                                : "NO TRAINER ASSIGNED")}
                          </p>

                          {trainer?.experience && (
                            <p className="text-xs text-gray-500 mt-1">
                              {trainer.experience} years experience
                            </p>
                          )}
                        </div>

                      </div>

                      <button
                        type="button"
                        disabled={isExpired || !plan._id}
                        onClick={() =>
                          handleOpenTrainerSelection(plan)
                        }
                        title={
                          isExpired
                            ? "Expired plans cannot be changed"
                            : ""
                        }
                        className="flex-shrink-0 bg-red-600/10
                                   border border-red-600/40
                                   text-red-400 hover:bg-red-600
                                   hover:text-white px-3 py-2
                                   text-[9px] font-black tracking-widest
                                   rounded-lg transition
                                   disabled:opacity-30 disabled:cursor-not-allowed"
                      >
                        {isExpired
                          ? "EXPIRED"
                          : trainerId
                          ? "CHANGE TRAINER"
                          : "ASSIGN TRAINER"}
                      </button>

                    </div>

                  </div>
                );
              })}

            </div>
          )}

        </div>
      </div>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-[9px] text-gray-500 tracking-widest">
        {label}
      </p>

      <p className="text-xs font-bold text-white mt-1 truncate">
        {value || "—"}
      </p>
    </div>
  );
}