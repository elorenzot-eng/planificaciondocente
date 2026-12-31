"use client";
import { useEffect, useRef, useState } from "react";
import { isEducAntayNative } from "../lib/native-client";
import { canBackWithinApp } from "../lib/tab-navigation";
import { requestNativeLogout, clearNativeSessionContext, nativeLoginPath } from "../lib/native-session";

export default function NativeBackBar({ onBack, canGoBack = true }: {
  onBack?: () => void;
  canGoBack?: boolean;
}) {
  const [native, setNative] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");
  const exitPending = useRef(false);
  useEffect(() => setNative(isEducAntayNative()), []);
  useEffect(() => {
    const checkRestoredPage = async (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      try {
        const response = await fetch("/api/session", { cache: "no-store", credentials: "same-origin" });
        if (!response.ok || !(await response.json()).user) window.location.replace(nativeLoginPath);
      } catch { window.location.reload(); }
    };
    window.addEventListener("pageshow", checkRestoredPage);
    return () => window.removeEventListener("pageshow", checkRestoredPage);
  }, []);

  const goBack = () => {
    if (!canGoBack || exitPending.current) return;
    if (onBack) {
      onBack();
    } else if (canBackWithinApp(document.referrer, window.location.href, window.history.length)) {
      window.history.back();
    } else {
      window.location.replace("/");
    }
  };

  const exit = async () => {
    if (exitPending.current) return;
    exitPending.current = true;
    setLeaving(true);
    setError("");
    try {
      await requestNativeLogout();
      try { clearNativeSessionContext(window.sessionStorage); } catch { /* storage can be disabled */ }
      window.location.replace(nativeLoginPath);
    } catch {
      setError("No se pudo cerrar la sesión. Comprueba tu conexión y vuelve a intentarlo.");
      exitPending.current = false;
      setLeaving(false);
    }
  };

  return <div className={`educantayNativeBackBar ${native ? "isNative" : "isMobileWeb"} noPrint`} role="navigation" aria-label="Navegación y cierre de sesión">
    <button type="button" className="educantayNativeBackButton" onClick={goBack} disabled={!canGoBack || leaving} aria-label="Regresar a la pantalla anterior">
      <span aria-hidden="true">←</span> Regresar
    </button>
    <button type="button" className="educantayNativeExitButton" onClick={exit} disabled={leaving} aria-label="Salir de EducAntay y cerrar sesión">
      {leaving ? "Cerrando…" : "Cerrar sesión"} <span aria-hidden="true">↪</span>
    </button>
    {error && <p className="educantayNativeExitError" role="alert">{error}</p>}
  </div>;
}
