/** A native device opens its welcome screen until the visitor expressly requests sign-in.
 * Explicit access, password recovery and renewal links retain their existing behavior. */
export function resolveGuestEntry(native: boolean, entered: boolean, params: URLSearchParams | null): "login" | "native-welcome" | "web-landing" {
 if (entered || params?.get("resetToken") || params?.get("renew") || params?.get("ingresar")) return "login";
 return native ? "native-welcome" : "web-landing";
}
