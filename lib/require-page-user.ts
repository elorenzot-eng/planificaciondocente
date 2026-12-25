import { redirect } from "next/navigation";
import { getActiveSessionUser } from "./active-session";
import { canAccessInstitutionalExams } from "./institutional-exams";

export async function requirePageUser() {
  const user = await getActiveSessionUser();
  if (!user) redirect("/?ingresar=1");
  return user;
}

export async function requireInstitutionalExamUser() {
  const user = await requirePageUser();
  if (!canAccessInstitutionalExams(user)) redirect("/?acceso=institucional");
  return user;
}
