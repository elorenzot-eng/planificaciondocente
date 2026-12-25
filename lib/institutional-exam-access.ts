import { getActiveSessionUser } from "./active-session";
import { canAccessInstitutionalExams, institutionalExamError } from "./institutional-exams";

export async function getInstitutionalExamAccess() {
  const user = await getActiveSessionUser();
  if (!user) return { ok: false as const, status: 401, error: "Debes iniciar sesión." };
  if (!canAccessInstitutionalExams(user)) return { ok: false as const, status: 403, error: institutionalExamError };
  return { ok: true as const, user };
}
