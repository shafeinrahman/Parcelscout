import { redirect } from "next/navigation";
import { Workspace } from "@/components/Workspace";
import { getSessionUserFromCookies } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getSessionUserFromCookies();
  if (!user) {
    redirect("/login");
  }

  return <Workspace user={user} />;
}
