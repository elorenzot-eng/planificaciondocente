import type { ReactNode } from "react";
import NativeBackBar from "../../components/NativeBackBar";
import { requireInstitutionalExamUser } from "../../lib/require-page-user";
export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  await requireInstitutionalExamUser();
  return <><NativeBackBar />{children}</>;
}
