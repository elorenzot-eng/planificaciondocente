"use client";
import { useEffect, useState } from "react";
import { isEducAntayNative } from "../lib/native-client";
import YanayAssistant from "./YanayAssistant";

// Keep the commercial assistant on the website, not inside the store app.
export default function NativeAwareYanay() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => setEnabled(!isEducAntayNative()), []);
  return enabled ? <YanayAssistant /> : null;
}
