import api from "./axios.api.js";

export const fetchAllMembers = () => api.get("/admin/fetchAllUser");

export const fetchParticularUser = (id) => {
  return api.get(`/admin/fetchParticularUser/${id}`);
};

export const registerMember = (formData) => {
  return api.post("/admin/registerUser", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
};

export const fetchAllTrainers = () => {
  return api.get("/admin/fetchAllTrainer");
};

export const assignPT = (memberId, trainerId, planId, payload) => {
  return api.post(
    `/admin/personal-training/${memberId}/${trainerId}/${planId}`,
    payload,
  );
};

export const fetchParticularTrainer = (id) => {
  return api.get(`/admin/fetchParticularTrainer/${id}`);
};

export const renewMembership = (userId, data) =>
  api.patch(`/admin/renewalSubscription/${userId}`, data);

// personal training
export const renewPT = (memberId, trainerId, planId, payload) => {
  return api.post(
    `/admin/personal-training-renewal/${memberId}/${trainerId}/${planId}`,
    payload,
  );
};

// trainers
export const registerTrainer = (formData) =>
  api.post("/admin/register-trainer", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const editTrainer = (id, data) =>
  api.patch(`/admin/edit-trainer/${id}`, data);

export const deleteTrainer = (id) => api.delete(`/admin/destroy-trainer/${id}`);

export const fetchAllTransactions = () =>
  api.get("/admin/fetchAllTransactions");

export const calculateTotalInLet = () => api.get("/admin/calculateTotalInLet");

// revenew part
export const fetchDashboardRevenue = () => api.get("/admin/dashboard-revenue");

export const fetchRevenueBySource = () => api.get("/admin/revenue-by-source");

export const fetchRecentTransactions = () =>
  api.get("/admin/recent-transactions");

// cafe
export const fetchAllCafeItem = () => api.get("/admin/fetchAllCafeItem");

export const destroyCafeItem = (id) => api.delete(`/admin/destroy-item/${id}`);

export const editCafeItem = (id, data) =>
  api.post(`/admin/edit-item/${id}`, data);

export const addCafeItem = (formData) => api.post("/admin/add-item", formData);

export const toggleCafeItemAvailability = (id) =>
  api.patch(`/admin/toggleAvailability/${id}`);

// cafe admin staff
export const addCafeAdmin = (data) => api.post("/admin/add-cafe-admin", data);

export const fetchAllCafeAdmin = () => api.get("/admin/fetchAllCafeAdmin");

export const destroyCafeAdmin = (id) =>
  api.delete(`/admin/destroyCafeAdmin/${id}`);

export const getCafeCategories = async () => {
  const { data } = await api.get("/admin/get/cafe/categories");
  return data.data;
};

export const addCafeCategory = async (name) => {
  const { data } = await api.post("/admin/add/cafe/category", { name });
  return data.data;
};

export const fetchAllAdmins = () => api.get("/admin/fetch/admins");

export const togglePermission = (permission, adminId, field) =>
  api.patch(`/admin/toggle/permission/${permission}/${adminId}`, null, {
    params: { field },
  });

// plans
export const fetchAllPlans = () => api.get("/admin/plan/fetch/all");
export const addPlan = (data) => api.post("/admin/plan/add", data);
export const destroyPlan = (id) => api.delete(`/admin/plan/destroy/${id}`);
export const addBenefit = (id, data) =>
  api.patch(`/admin/plan/add/benefit/${id}`, data);
export const removeBenefit = (planId, benefitId) =>
  api.patch(`/admin/plan/remove/benefit/${planId}/${benefitId}`);
export const editPlan = (id, data) => api.patch(`/admin/plan/edit/${id}`, data);

export const createPaymentIn = (data) =>
  api.post("/admin/add/payment/in", data);

// Diet management
export const generateDiet = (userId, formData) =>
  api.post("/admin/diet/generate", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const editDiet = (dietId, formData) =>
  api.patch(`/admin/diet/edit/${dietId}`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const approveDiet = (dietId) =>
  api.patch(`/admin/diet/approve/${dietId}`, { status: "approved" });

export const checkDietExists = (userId) =>
  api.get(`/admin/diet/check/${userId}`);

export const showParticularDiet = (userId) =>
  api.get(`/admin/diet/show/${userId}`);

export const unlockDiet = (dietId) =>
  api.patch(`/admin/diet/approve/${dietId}`, { status: "draft" });


// from adminFace.api.js
export const uploadTrainerVerificationAvatar = (
  trainerId,
  files
) => {
  const formData = new FormData();

  files.forEach((file) => {
    formData.append(
      "verificationAvatar",
      file,
      file.name
    );
  });

  return api.patch(
    `/admin/trainer/${trainerId}/verification-avatar`,
    formData,
    {
      timeout: 120000,
    }
  );
};


export const getTrainerVerificationPhotos = async (
  trainerId
) => {
  const { data } = await api.get(
    `/admin/trainer/${trainerId}/verification-photos`
  );

  return data?.data?.photos ?? [];
};



export const createTrainerBonus = async (trainerId, payload) => {
  const res = await api.post(`/admin/trainer/bonus/create/${trainerId}`, payload);
  return res.data;
};

// PATCH /admin/trainer/bonus/edit/:bonusId   body: { bonusAmount, referrence }
export const editTrainerBonus = async (bonusId, payload) => {
  const res = await api.patch(`/admin/trainer/bonus/edit/${bonusId}`, payload);
  return res.data;
};

// DELETE /admin/trainer/bonus/delete/:bonusId
export const deleteTrainerBonus = async (bonusId) => {
  const res = await api.delete(`/admin/trainer/bonus/delete/${bonusId}`);
  return res.data;
};

// GET /admin/trainer/bonus/fetch/:trainerId
export const fetchTrainerBonuses = async (trainerId) => {
  const res = await api.get(`/admin/trainer/bonus/fetch/${trainerId}`);
  return res.data;
};


export const registerAdmin = (payload) => api.post("/admin/register", payload);