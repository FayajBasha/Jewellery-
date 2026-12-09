import type {
  CustomerUser,
  DynamicCategory,
  JewelryItem,
  JewelryItemInput,
  MetalRate,
  StoreSettings,
  StorefrontVisuals,
  VisitInquiry,
} from '../types/jewelry';

const TOKEN_KEY = 'raza_jewel_admin_token';

export function getAdminToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token: string | null) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

function authHeaders(): Record<string, string> {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    const error = new Error(err?.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      linkedCount?: number;
    };
    error.status = res.status;
    if (typeof err?.linkedCount === 'number') error.linkedCount = err.linkedCount;
    throw error;
  }
  return res.json() as Promise<T>;
}

export const api = {
  async getCategories(): Promise<DynamicCategory[]> {
    const res = await fetch('/api/categories', { cache: 'no-store' });
    return handleJson<DynamicCategory[]>(res);
  },

  async createCategory(payload: {
    name: string;
    metalGroup: 'GOLD' | 'SILVER';
    isMainCircle?: boolean;
  }): Promise<DynamicCategory> {
    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(payload),
    });
    return handleJson<DynamicCategory>(res);
  },

  async updateCategory(
    id: string,
    payload: { name: string; metalGroup?: 'GOLD' | 'SILVER'; isMainCircle?: boolean }
  ): Promise<DynamicCategory> {
    const res = await fetch(`/api/categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(payload),
    });
    return handleJson<DynamicCategory>(res);
  },

  async deleteCategory(
    id: string,
    reassignTo?: string
  ): Promise<{ deleted: boolean; reassignedCount: number }> {
    const qs = reassignTo ? `?reassignTo=${encodeURIComponent(reassignTo)}` : '';
    const res = await fetch(`/api/categories/${encodeURIComponent(id)}${qs}`, {
      method: 'DELETE',
      headers: { ...authHeaders() },
    });
    return handleJson<{ deleted: boolean; reassignedCount: number }>(res);
  },

  async getRates(): Promise<MetalRate[]> {
    const res = await fetch('/api/rates', { cache: 'no-store' });
    return handleJson<MetalRate[]>(res);
  },

  async updateRates(rates: { purityKey: string; ratePerGram: number }[]): Promise<MetalRate[]> {
    const res = await fetch('/api/rates', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ rates }),
    });
    return handleJson<MetalRate[]>(res);
  },

  async getItems(): Promise<JewelryItem[]> {
    const res = await fetch('/api/items', { cache: 'no-store' });
    return handleJson<JewelryItem[]>(res);
  },

  async createItem(input: JewelryItemInput): Promise<JewelryItem> {
    const res = await fetch('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(input),
    });
    return handleJson<JewelryItem>(res);
  },

  async updateItem(id: number, input: JewelryItemInput): Promise<JewelryItem> {
    const res = await fetch(`/api/items/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(input),
    });
    return handleJson<JewelryItem>(res);
  },

  async deleteItem(id: number): Promise<void> {
    const res = await fetch(`/api/items/${id}`, {
      method: 'DELETE',
      headers: { ...authHeaders() },
    });
    await handleJson(res);
  },

  async getSettings(): Promise<StoreSettings> {
    const res = await fetch('/api/settings', { cache: 'no-store' });
    return handleJson<StoreSettings>(res);
  },

  async updateSettings(settings: Omit<StoreSettings, 'updatedAt'>): Promise<StoreSettings> {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(settings),
    });
    return handleJson<StoreSettings>(res);
  },

  async getVisuals(): Promise<StorefrontVisuals> {
    const res = await fetch('/api/visuals', { cache: 'no-store' });
    return handleJson<StorefrontVisuals>(res);
  },

  async updateVisuals(visuals: Omit<StorefrontVisuals, 'updatedAt'>): Promise<StorefrontVisuals> {
    const res = await fetch('/api/visuals', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(visuals),
    });
    return handleJson<StorefrontVisuals>(res);
  },

  async submitInquiry(payload: {
    customerName: string;
    phone: string;
    preferredDate: string;
    itemSkus: string[];
    notes: string;
  }): Promise<VisitInquiry> {
    const res = await fetch('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return handleJson<VisitInquiry>(res);
  },

  async getInquiries(): Promise<VisitInquiry[]> {
    const res = await fetch('/api/inquiries', {
      headers: { ...authHeaders() },
    });
    return handleJson<VisitInquiry[]>(res);
  },

  async deleteInquiry(id: number): Promise<void> {
    const res = await fetch(`/api/inquiries/${id}`, {
      method: 'DELETE',
      headers: { ...authHeaders() },
    });
    await handleJson(res);
  },

  async getUserFavorites(userId: string): Promise<number[]> {
    const res = await fetch(`/api/favorites?userId=${encodeURIComponent(userId)}`);
    const data = await handleJson<{ favoriteIds: number[] }>(res);
    return Array.isArray(data.favoriteIds) ? data.favoriteIds : [];
  },

  async saveUserFavorites(userId: string, favoriteIds: number[]): Promise<number[]> {
    const res = await fetch('/api/favorites', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, favoriteIds }),
    });
    const data = await handleJson<{ favoriteIds: number[] }>(res);
    return Array.isArray(data.favoriteIds) ? data.favoriteIds : [];
  },

  async signInGoogle(credential: string): Promise<CustomerUser> {
    const res = await fetch('/api/user-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential }),
    });
    const data = await handleJson<{ user: CustomerUser }>(res);
    return data.user;
  },

  async signInProfile(name: string, email: string): Promise<CustomerUser> {
    const res = await fetch('/api/user-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email }),
    });
    const data = await handleJson<{ user: CustomerUser }>(res);
    return data.user;
  },

  async uploadImage(dataUrl: string): Promise<{ url: string }> {
    const res = await fetch('/api/upload-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ dataUrl }),
    });
    return handleJson<{ url: string }>(res);
  },

  async verifyAdmin(): Promise<boolean> {
    if (!getAdminToken()) return false;
    const res = await fetch('/api/admin-auth', { headers: { ...authHeaders() } });
    if (!res.ok) return false;
    const data = await res.json().catch(() => ({ authenticated: false }));
    return Boolean(data.authenticated);
  },

  async getAdminAuthStatus(): Promise<{
    authenticated: boolean;
    username: string | null;
    hasCustomCredentials: boolean;
  }> {
    const res = await fetch('/api/admin-auth', { headers: { ...authHeaders() } });
    if (!res.ok) return { authenticated: false, username: null, hasCustomCredentials: false };
    return res.json();
  },

  async loginAdmin(passcode: string, username?: string): Promise<{ token: string; username: string }> {
    const res = await fetch('/api/admin-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, passcode }),
    });
    const data = await handleJson<{ token: string; username: string }>(res);
    setAdminToken(data.token);
    return data;
  },

  async updateAdminCredentials(payload: {
    currentPassword: string;
    newUsername: string;
    newPassword: string;
  }): Promise<{ updated: boolean; username: string; token: string }> {
    const res = await fetch('/api/admin-auth', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify(payload),
    });
    const data = await handleJson<{ updated: boolean; username: string; token: string }>(res);
    if (data.token) setAdminToken(data.token);
    return data;
  },
};
