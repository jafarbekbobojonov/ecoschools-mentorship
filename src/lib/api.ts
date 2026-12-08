import type { AppDatabase, UploadedAttachment, UserProfile, UserRole } from '../types/domain';

// Keep auth token strictly in JS memory (never localStorage/sessionStorage)
let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  const res = await fetch(path, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;
  if (!res.ok) {
    throw new ApiError(
      data?.error || `So‘rov xatosi (${res.status})`,
      res.status
    );
  }
  return data as T;
}

export interface WorkspaceState extends Omit<AppDatabase, 'users'> {
  user: UserProfile;
  users: UserProfile[];
}

export async function loginWithEmail(email: string, password: string) {
  const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ login: email, email, password }),
  });
  setAuthToken(res.token);
  return res.user;
}

export async function changeOwnPassword(currentPassword: string, newPassword: string) {
  return apiRequest<{ ok: boolean }>('/api/auth/password', {
    method: 'PATCH',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function updateOwnProfile(payload: { fullName: string; phone?: string }) {
  return apiRequest<{ user: UserProfile }>('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function createAdminUser(payload: {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  schoolId?: string | null;
  assignedDistrictIds?: string[];
  phone?: string;
}) {
  return apiRequest<{ user: UserProfile }>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminUser(
  userId: string,
  payload: {
    fullName?: string;
    email?: string;
    role?: UserRole;
    schoolId?: string | null;
    assignedDistrictIds?: string[];
    phone?: string;
    newPassword?: string;
  }
) {
  return apiRequest<{ user: UserProfile }>(`/api/admin/users/${userId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminUser(userId: string) {
  return apiRequest<{ ok: boolean }>(`/api/admin/users/${userId}`, {
    method: 'DELETE',
  });
}

export async function fetchWorkspaceState(): Promise<WorkspaceState> {
  return apiRequest<WorkspaceState>('/api/state');
}

export async function uploadFile(file: File, isPublic = false): Promise<UploadedAttachment> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Faylni o‘qishda xatolik yuz berdi.'));
    reader.readAsDataURL(file);
  });
  const res = await apiRequest<{ attachment: UploadedAttachment }>('/api/upload', {
    method: 'POST',
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      dataUrl,
      isPublic,
    }),
  });
  return res.attachment;
}
