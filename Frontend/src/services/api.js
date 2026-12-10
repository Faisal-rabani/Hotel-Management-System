import axios from 'axios';
import { getAuthToken } from './auth.js';

export const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = getAuthToken('dashboard');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const readArray = (response, key) => response?.data?.data?.[key] || [];
const readObject = (response, key) => response?.data?.data?.[key] || null;

export const getApiErrorMessage = (error) => {
  return (
    error?.response?.data?.message ||
    error?.message ||
    'Unexpected error while connecting to the backend.'
  );
};

export const dashboardApi = {
  // Auth
  async login(payload) {
    const response = await api.post('/dashboard/auth/login', payload);
    return {
      token: response?.data?.token || '',
      user: response?.data?.data || null,
    };
  },

  async forgotEmployeePassword(email) {
    const response = await api.post('/dashboard/auth/forgot-password', { email });
    return response.data;
  },

  async verifyEmployeeResetCode(email, resetCode) {
    const response = await api.post('/dashboard/auth/reset-code', { email, resetCode });
    return response.data;
  },

  async resetEmployeePassword(email, newPassword) {
    const response = await api.post('/dashboard/auth/reset-password', { email, newPassword });
    return response.data;
  },

  // Dashboard & Reports
  async getDashboardStats() {
    const response = await api.get('/dashboard/stats');
    return response?.data?.data || null;
  },

  async getReports() {
    const response = await api.get('/dashboard/reports');
    return response?.data?.data || null;
  },

  // Rooms
  async getRooms() {
    const response = await api.get('/dashboard/rooms');
    return readArray(response, 'rooms');
  },

  async getAvailableRooms() {
    const response = await api.get('/dashboard/rooms/available');
    return readArray(response, 'rooms');
  },

  async getRoomHistory(id) {
    const response = await api.get(`/dashboard/rooms/${id}/history`);
    return response?.data?.data || { room: null, history: [] };
  },

  async createRoom(payload) {
    const response = await api.post('/dashboard/rooms', payload);
    return readObject(response, 'room');
  },

  async updateRoom(id, payload) {
    const response = await api.put(`/dashboard/rooms/${id}`, payload);
    return readObject(response, 'room');
  },

  async deleteRoom(id) {
    const response = await api.delete(`/dashboard/rooms/${id}`);
    return response.data;
  },

  // Room Categories
  async getRoomCategories() {
    const response = await api.get('/dashboard/room-categories');
    return readArray(response, 'categories');
  },

  async createRoomCategory(payload) {
    const response = await api.post('/dashboard/room-categories', payload);
    return readObject(response, 'category');
  },

  async updateRoomCategory(id, payload) {
    const response = await api.put(`/dashboard/room-categories/${id}`, payload);
    return readObject(response, 'category');
  },

  async deleteRoomCategory(id) {
    const response = await api.delete(`/dashboard/room-categories/${id}`);
    return response.data;
  },

  // Guests
  async getGuests() {
    const response = await api.get('/dashboard/guests');
    return readArray(response, 'guests');
  },

  async getGuestHistory(id) {
    const response = await api.get(`/dashboard/guests/${id}/history`);
    return response?.data?.data || { guest: null, stays: [], payments: [], waterSupplies: [] };
  },

  async createGuest(payload) {
    const response = await api.post('/dashboard/guests/register', payload);
    return readObject(response, 'guest');
  },

  async updateGuest(id, payload) {
    const response = await api.put(`/dashboard/guests/${id}`, payload);
    return readObject(response, 'guest');
  },

  async deleteGuest(id) {
    const response = await api.delete(`/dashboard/guests/${id}`);
    return response.data;
  },

  // Stays (Check-in / Check-out)
  async getBookings(params = {}) {
    const response = await api.get('/dashboard/bookings', { params });
    return readArray(response, 'bookings');
  },

  async getActiveStays() {
    const response = await api.get('/dashboard/bookings/active');
    return readArray(response, 'stays');
  },

  async getBooking(id) {
    const response = await api.get(`/dashboard/bookings/${id}`);
    return response?.data?.data || null;
  },

  async checkIn(payload) {
    const response = await api.post('/dashboard/bookings/check-in', payload);
    return response?.data?.data || null;
  },

  async checkOut(id, payload) {
    const response = await api.post(`/dashboard/bookings/${id}/check-out`, payload);
    return response?.data?.data || null;
  },

  async updateBooking(id, payload) {
    const response = await api.put(`/dashboard/bookings/${id}`, payload);
    return response?.data?.data || null;
  },

  async cancelBooking(id, cancelReason) {
    const response = await api.put(`/dashboard/bookings/${id}/cancel`, { cancelReason });
    return readObject(response, 'booking');
  },

  // Water Bottle Services
  async getWaterBottleSupplies(params = {}) {
    const response = await api.get('/dashboard/water-bottles', { params });
    return readArray(response, 'supplies');
  },

  async createWaterBottleSupply(payload) {
    const response = await api.post('/dashboard/water-bottles', payload);
    return response?.data?.data || null;
  },

  async deleteWaterBottleSupply(id) {
    const response = await api.delete(`/dashboard/water-bottles/${id}`);
    return response.data;
  },

  // Manual Payments
  async getPayments(params = {}) {
    const response = await api.get('/dashboard/payments', { params });
    return readArray(response, 'payments');
  },

  async createPayment(payload) {
    const response = await api.post('/dashboard/payments', payload);
    return response?.data?.data || null;
  },

  async deletePayment(id) {
    const response = await api.delete(`/dashboard/payments/${id}`);
    return response.data;
  },

  // Invoices
  async getInvoices() {
    const response = await api.get('/dashboard/invoices');
    return readArray(response, 'invoices');
  },

  async getInvoice(id) {
    const response = await api.get(`/dashboard/invoices/${id}`);
    return response?.data?.data || null;
  },

  async getInvoiceByBookingId(bookingId) {
    const response = await api.get(`/dashboard/invoices/booking/${bookingId}`);
    return response?.data?.data || null;
  },

  // Employees (Settings - Admin/Manager)
  async getEmployees() {
    const response = await api.get('/dashboard/employees');
    return readArray(response, 'employees');
  },

  async createEmployee(payload) {
    const response = await api.post('/dashboard/employees/register', payload);
    return response?.data?.data || null;
  },

  async setEmployeeActiveStatus(id, isActive) {
    const response = await api.put(`/dashboard/employees/${id}/status`, { isActive });
    return readObject(response, 'employee');
  },

  async updateEmployee(id, payload) {
    const response = await api.put(`/dashboard/employees/${id}`, payload);
    return readObject(response, 'employee');
  },

  async deleteEmployee(id) {
    const response = await api.delete(`/dashboard/employees/${id}`);
    return response.data;
  },
};

export default api;
