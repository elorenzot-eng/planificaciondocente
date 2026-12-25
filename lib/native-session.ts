/** Clears the server cookie before leaving the authenticated workspace. */
export async function requestNativeLogout(request: typeof fetch = fetch): Promise<void> {
  const response = await request("/api/session", {
    method: "DELETE",
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) throw new Error("No se pudo cerrar la sesión.");
}

export const nativeLoginPath = "/?ingresar=1";

export function clearNativeSessionContext(storage: Storage): void {
  // Context used to open or reuse an individual teacher's work, not saved documents.
  for (let i = storage.length - 1; i >= 0; i--) {
    const key = storage.key(i);
    if (key?.startsWith("educantay")) storage.removeItem(key);
  }
}
