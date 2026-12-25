/** Device detection is UX-only; authentication and subscription are checked on the server. */
export function isEducAntayAndroidUserAgent(userAgent: string | null | undefined): boolean {
  return typeof userAgent === "string" && /\bEducAntayAndroid\/[0-9.]+\b/i.test(userAgent);
}
export function isEducAntayNative(): boolean {
  if (typeof window === "undefined") return false;
  if (isEducAntayAndroidUserAgent(window.navigator.userAgent)) return true;
  try {
    const cap = (window as any).Capacitor;
    return !!cap && (typeof cap.isNativePlatform === "function" ? cap.isNativePlatform() : typeof cap.getPlatform === "function" && cap.getPlatform() !== "web");
  } catch { return false; }
}
