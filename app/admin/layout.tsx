import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { template: "%s · Admin · StudyHub", default: "Admin · StudyHub" },
  robots: { index: false, follow: false },
};

/** The admin area. Each page checks the role itself (lib/admin/auth.ts). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
