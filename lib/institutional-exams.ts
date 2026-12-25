export const institutionalExamError = "Los ensayos SIMCE y PAES son exclusivos de los planes institucionales.";
export function canAccessInstitutionalExams(account: { role?: string | null; accountType?: string | null } | null | undefined): boolean {
  return !!account && (account.role === "SUPERADMIN" || account.accountType === "INSTITUTIONAL");
}
