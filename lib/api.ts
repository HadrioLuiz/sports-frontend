const API_URL = process.env.NEXT_PUBLIC_API_URL;

export function saveAuth(token: string, user: { id: number; name: string; email: string }) {
  localStorage.setItem("sc_token", token);
  localStorage.setItem("sc_user", JSON.stringify(user));
}

export function getToken(): string | null {
  return localStorage.getItem("sc_token");
}

export function getUser(): { id: number; name: string; email: string } | null {
  const raw = localStorage.getItem("sc_user");
  return raw ? JSON.parse(raw) : null;
}

export function clearAuth() {
  localStorage.removeItem("sc_token");
  localStorage.removeItem("sc_user");
}

export async function apiFetch(path: string, options: RequestInit = {}) {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const baseUrl = API_URL?.replace(/\/+$/, ""); // remove barra(s) no final
  const res = await fetch(`${baseUrl}${path}`, { ...options, headers });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail || `Erro ${res.status}`);
  }

  return res.json();
}