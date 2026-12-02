import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireWaiter } from "@/lib/permissions";
import { WorkspaceNavigation } from "@/components/brand/workspace-navigation";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function WaiterLayout({ children }: { children: ReactNode }) {
  await requireWaiter();
  return <div className="min-h-screen lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]">
    <WorkspaceNavigation role="waiter" />
    <div className="min-w-0">{children}</div>
  </div>;
}
