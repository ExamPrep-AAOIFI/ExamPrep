import { Badge } from "@/components/ui/badge";
import type { ContentStatus } from "@/lib/content/types";

const LABELS: Record<Exclude<ContentStatus, "published">, string> = {
  draft: "Draft",
  in_review: "In review",
  approved: "Approved",
};

/** A quiet note on content that is not published yet. Hidden when published. */
export function StatusBadge({ status }: { status: ContentStatus }) {
  if (status === "published") return null;
  return (
    <Badge variant="outline" title="Content status (shown during development)">
      {LABELS[status]}
    </Badge>
  );
}
