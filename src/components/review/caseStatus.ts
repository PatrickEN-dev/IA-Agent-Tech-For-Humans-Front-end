import type { ReviewCase } from "@/types/api";

export type CaseStatus = "open" | "approved" | "rejected";

export function statusOf(item: ReviewCase): CaseStatus {
  if (item.outcome === "pending_review") return "open";
  return item.outcome === "approved" ? "approved" : "rejected";
}
