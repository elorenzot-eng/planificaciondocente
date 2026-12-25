"use client";
import { useEffect, useState } from "react";
import { isEducAntayNative } from "../lib/native-client";
import { canBackWithinApp } from "../lib/tab-navigation";

export default function NativeBackBar({ onBack, canGoBack = true }: {
  onBack?: () => void;
  canGoBack?: boolean;
}) {
  const [native, setNative] = useState(false);
  useEffect(() => setNative(isEducAntayNative()), []);
  if (!native) return null;

  const goBack = () => {
    if (!canGoBack) return;
    if (onBack) {
      onBack();
    } else if (canBackWithinApp(document.referrer, window.location.href, window.history.length)) {
      window.history.back();
    } else {
      window.location.replace("/");
    }
  };

  return <div className="educantayNativeBackBar noPrint">
    <button type="button" className="educantayNativeBackButton" onClick={goBack} disabled={!canGoBack} aria-label="Regresar a la pantalla anterior">
      <span aria-hidden="true">←</span> Regresar
    </button>
  </div>;
}
