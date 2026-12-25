import type { ReactNode } from "react";
import { requirePageUser } from "../../lib/require-page-user";
export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  await requirePageUser();
  return <>{children}</>;
}
