import { getSession } from "./auth";
import { prisma } from "./prisma";

export async function getActiveSessionUser() {
  const session = await getSession();
  if (typeof session?.id !== "string") return null;
  return prisma.user.findFirst({
    where: { id: session.id, active: true },
    select: { id: true, role: true, accountType: true, monthlyAiLimit: true, monthlyAiUsed: true },
  });
}
