import api from './axios.api.js';

// Reuse existing cookie auth, role-specific refresh and VITE_API_URL.
export async function onlinePTRequest(path, method = 'GET', body) {
  try {
    const { data } = await api.request({ url: path, method, data: body });
    if (!data?.success) throw new Error(data?.message || 'Unable to complete request');
    return data.data;
  } catch (error) {
    throw new Error(error?.response?.data?.message || error.message || 'Unable to connect');
  }
}
export const money = paise => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(paise || 0) / 100);
export const ist = date => date ? new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST' : 'Not recorded';
export const statusLabel = value => String(value || 'unknown').replaceAll('_', ' ');
