import { Badge, type BadgeTone } from "@/components/ui/badge";

/**
 * Central registry of status → label/tone. Keeping this in one place guarantees
 * the same status always looks the same across modules.
 */
const registry: Record<string, { label: string; tone: BadgeTone }> = {
  // Tasks
  not_started: { label: "Not Started", tone: "neutral" },
  in_progress: { label: "In Progress", tone: "info" },
  submitted: { label: "Submitted", tone: "info" },
  under_review: { label: "Under Review", tone: "warn" },
  revision_required: { label: "Revision Required", tone: "signal" },
  completed: { label: "Completed", tone: "ok" },
  // Events & programs
  draft: { label: "Draft", tone: "neutral" },
  planned: { label: "Planned", tone: "info" },
  ongoing: { label: "Ongoing", tone: "ok" },
  cancelled: { label: "Cancelled", tone: "signal" },
  archived: { label: "Archived", tone: "neutral" },
  // Approvals / letters
  pending: { label: "Pending", tone: "warn" },
  pending_approval: { label: "Pending Approval", tone: "warn" },
  approved: { label: "Approved", tone: "ok" },
  rejected: { label: "Rejected", tone: "signal" },
  issued: { label: "Issued", tone: "dark" },
  // Members
  active: { label: "Active", tone: "ok" },
  alumni: { label: "Alumni", tone: "neutral" },
  inactive: { label: "Inactive", tone: "warn" },
  resigned: { label: "Resigned", tone: "signal" },
  // Attendance
  present: { label: "Present", tone: "ok" },
  late: { label: "Late", tone: "warn" },
  excused: { label: "Excused", tone: "info" },
  absent: { label: "Absent", tone: "signal" },
  online_exception: { label: "Online (Exception)", tone: "info" },
  // Priority
  high: { label: "High", tone: "signal" },
  medium: { label: "Medium", tone: "warn" },
  low: { label: "Low", tone: "neutral" },
  // Recruitment
  applicant: { label: "Applicant", tone: "info" },
  scheduled: { label: "Scheduled", tone: "info" },
  registered: { label: "Registered", tone: "neutral" },
  interview: { label: "Interview", tone: "info" },
  trial: { label: "Trial Period", tone: "warn" },
  exam: { label: "Exam / Eval", tone: "info" },
  decision: { label: "Pending Decision", tone: "warn" },
  accepted: { label: "Accepted", tone: "ok" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
  // Letters & signatures
  unsigned: { label: "Unsigned", tone: "neutral" },
  signed: { label: "Signed", tone: "ok" },
  void: { label: "Void", tone: "signal" },
  // Finance
  income: { label: "Income", tone: "ok" },
  expense: { label: "Expense", tone: "signal" },
  // Inventory
  available: { label: "Available", tone: "ok" },
  borrowed: { label: "Borrowed", tone: "warn" },
  returned: { label: "Returned", tone: "ok" },
  damaged: { label: "Damaged", tone: "signal" },
  under_maintenance: { label: "Maintenance", tone: "info" },
  // Projects & Knowledge
  planning: { label: "Planning", tone: "neutral" },
  on_hold: { label: "On Hold", tone: "warn" },
  in_review: { label: "In Review", tone: "warn" },
  published: { label: "Published", tone: "ok" },
};

export function StatusBadge({ status }: { status: string }) {
  const entry = registry[status] ?? { label: status, tone: "neutral" as BadgeTone };
  return (
    <Badge tone={entry.tone} dot>
      {entry.label}
    </Badge>
  );
}
