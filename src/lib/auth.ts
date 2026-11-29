import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

/** Bejelentkezett admin, különben átirányítás a belépésre. Minden admin oldalon és műveletben hívjuk. */
export async function requireAdmin() {
  const session = await auth();
  if (!session?.user) redirect("/admin/belepes");
  return session.user;
}
