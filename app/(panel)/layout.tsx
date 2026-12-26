import type { ReactNode } from "react";
import AccessShell from "@/components/access-shell";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return <AccessShell>{children}</AccessShell>;
}
