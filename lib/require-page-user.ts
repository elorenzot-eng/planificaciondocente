import { redirect } from "next/navigation";
import { getActiveSessionUser } from "./active-session";

export async function requirePageUser() {
  const user = await getActiveSessionUser();
  if (!user) redirect("/?ingresar=1");
  return user;
}
