/** Same token key as localSidecar — STT routes require Bearer auth. */

const LS_TOKEN = "ia.ragSidecarToken";

export function resolveSttToken(): string {
  try {
    return localStorage.getItem(LS_TOKEN) || "";
  } catch {
    return "";
  }
}

export function sttAuthHeaders(): Record<string, string> {
  const token = resolveSttToken();
  if (!token) {
    return {};
  }
  return { Authorization: `Bearer ${token}` };
}
