"use client";

import { useSearchParams } from "next/navigation";

/** Home, after "Delete my account". */
export function AccountDeletedNotice() {
  const params = useSearchParams();
  if (params.get("account") !== "deleted") return null;
  return (
    <p role="status" className="mb-8 rounded-xl border border-info bg-info-soft px-5 py-4 text-info-strong">
      Your account and all your data have been deleted. Thank you for studying with StudyHub.
    </p>
  );
}
