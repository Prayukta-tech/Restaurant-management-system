const TOKEN_KEY = 'rms_auth_token';
const USER_KEY = 'rms_auth_user';

export function getStoredAuth() {
  const token = localStorage.getItem(TOKEN_KEY);
  const rawUser = localStorage.getItem(USER_KEY);
  if (!token || !rawUser) return { token: null, user: null };
  try {
    return { token, user: JSON.parse(rawUser) };
  } catch {
    return { token: null, user: null };
  }
}

export function saveAuth(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request(path, options = {}) {
  const { token } = getStoredAuth();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(path, {
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  login: (body) => request('/api/auth/login', { method: 'POST', body }),
  register: (body) => request('/api/auth/register', { method: 'POST', body }),
  me: () => request('/api/users/me'),
  getUsers: () => request('/api/users'),
  createUser: (body) => request('/api/users', { method: 'POST', body }),
  updateUser: (id, body) => request(`/api/users/${id}`, { method: 'PATCH', body }),

  getTables: () => request('/api/tables'),
  createTable: (body) => request('/api/tables', { method: 'POST', body }),
  updateTableStatus: (id, body) => request(`/api/tables/${id}/status`, { method: 'PATCH', body }),

  getReservations: () => request('/api/reservations'),
  createReservation: (body) => request('/api/reservations', { method: 'POST', body }),
  updateReservation: (id, body) => request(`/api/reservations/${id}`, { method: 'PATCH', body }),

  getMenu: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params.available !== undefined) qs.set('available', String(params.available));
    const q = qs.toString();
    return request(`/api/menu${q ? `?${q}` : ''}`);
  },
  createMenuItem: (body) => request('/api/menu', { method: 'POST', body }),
  updateMenuItem: (id, body) => request(`/api/menu/${id}`, { method: 'PATCH', body }),
  deleteMenuItem: (id) => request(`/api/menu/${id}`, { method: 'DELETE' }),

  getOrders: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    const q = qs.toString();
    return request(`/api/orders${q ? `?${q}` : ''}`);
  },
  createOrder: (body) => request('/api/orders', { method: 'POST', body }),
  updateOrder: (id, body) => request(`/api/orders/${id}`, { method: 'PATCH', body }),
  updateOrderStatus: (id, status) => request(`/api/orders/${id}/status`, { method: 'PATCH', body: { status } }),
  updateOrderItemStatus: (orderId, itemId, itemStatus) =>
    request(`/api/orders/${orderId}/items/${itemId}/status`, { method: 'PATCH', body: { itemStatus } }),

  getKdsTickets: () => request('/api/kds/tickets'),
  bumpKdsTicket: (orderId) => request(`/api/kds/tickets/${orderId}/bump`, { method: 'PATCH' }),

  getOrderBill: (orderId) => request(`/api/orders/${orderId}/bill`),
  createPayment: (body) => request('/api/payments', { method: 'POST', body }),
  getPayments: () => request('/api/payments'),

  getInventory: (lowStockOnly = false) =>
    request(`/api/inventory${lowStockOnly ? '?lowStockOnly=true' : ''}`),
  createInventory: (body) => request('/api/inventory', { method: 'POST', body }),
  updateInventory: (id, body) => request(`/api/inventory/${id}`, { method: 'PATCH', body }),

  getSalesReport: (from, to) => {
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    const q = qs.toString();
    return request(`/api/reports/sales${q ? `?${q}` : ''}`);
  },
  getPopularItemsReport: (from, to) => {
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    const q = qs.toString();
    return request(`/api/reports/popular-items${q ? `?${q}` : ''}`);
  },
  getCustomersReport: () => request('/api/reports/customers'),

  getFeedback: () => request('/api/feedback'),
  submitFeedback: (body) => request('/api/feedback', { method: 'POST', body }),
  getAuditLogs: () => request('/api/audit-logs'),

  getSettings: () => request('/api/settings'),
  updateSettings: (body) => request('/api/settings', { method: 'PATCH', body }),
};

export function formatTime12h(hhmm = '11:00') {
  const [hStr, mStr] = String(hhmm).split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
