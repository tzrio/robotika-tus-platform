import type { ActivityLogEntry, Announcement, ApprovalItem, ManagementPeriod, OrgEvent, TaskItem } from "@/types";
import { seedEvents, seedTasks } from "./rms-seed";

/**
 * MOCK DATA for portal dashboards. Names, numbers and dates are invented for
 * UI development only. Replaced by database-backed repositories in Phase 4.
 */

export const mockPeriods: ManagementPeriod[] = [
  { id: "p-2027", name: "2027", status: "active", startsOn: "2027-01-01", endsOn: "2027-12-31" },
  { id: "p-2026", name: "2026", status: "archived", startsOn: "2026-01-01", endsOn: "2026-12-31" },
  { id: "p-2025", name: "2025", status: "archived", startsOn: "2025-01-01", endsOn: "2025-12-31" },
];

export const mockEvents: OrgEvent[] = seedEvents;

export const attendanceTrend = [
  { label: "M1", rate: 91 },
  { label: "M2", rate: 88 },
  { label: "M3", rate: 84 },
  { label: "M4", rate: 90 },
  { label: "M5", rate: 79 },
  { label: "M6", rate: 86 },
  { label: "M7", rate: 89 },
  { label: "M8", rate: 92 },
];

export interface DivisionProgress {
  division: string;
  members: number;
  tasksDone: number;
  tasksTotal: number;
  attendance: number;
}

export const divisionProgress: DivisionProgress[] = [
  { division: "Software", members: 14, tasksDone: 18, tasksTotal: 29, attendance: 90 },
  { division: "Mechanical", members: 12, tasksDone: 11, tasksTotal: 20, attendance: 85 },
  { division: "Electrical", members: 11, tasksDone: 9, tasksTotal: 19, attendance: 83 },
  { division: "Kominfo", members: 11, tasksDone: 15, tasksTotal: 21, attendance: 93 },
];

export const programProgress = [
  { name: "Annual Competition Preparation", progress: 54, owner: "All divisions" },
  { name: "Internal Training Series", progress: 70, owner: "Wakil Ketua" },
  { name: "Open House & Promotion", progress: 38, owner: "Kominfo" },
  { name: "Workshop Equipment Upgrade", progress: 25, owner: "Mechanical" },
];

export const pendingApprovals: ApprovalItem[] = [
  {
    id: "ap1",
    kind: "Letter",
    title: "Surat Peminjaman – Lab Elektro",
    requestedBy: "Sekretaris",
    requestedAt: "2027-01-05T10:20:00+07:00",
  },
  {
    id: "ap2",
    kind: "Budget",
    title: "Workshop consumables – Q1",
    requestedBy: "Bendahara",
    requestedAt: "2027-01-04T14:00:00+07:00",
  },
  {
    id: "ap3",
    kind: "Event proposal",
    title: "Open House Robotika",
    requestedBy: "Wakil Ketua",
    requestedAt: "2027-01-03T09:45:00+07:00",
  },
];

export const financeMonthly = [
  { month: "Aug", income: 4.2, expense: 3.1 },
  { month: "Sep", income: 3.8, expense: 4.5 },
  { month: "Oct", income: 6.1, expense: 3.9 },
  { month: "Nov", income: 2.9, expense: 2.4 },
  { month: "Dec", income: 5.4, expense: 4.8 },
  { month: "Jan", income: 3.3, expense: 1.9 },
];

export const financeSummary = {
  balance: 18_450_000,
  incomeMonth: 3_300_000,
  expenseMonth: 1_900_000,
  budgetUsedPercent: 41,
};

export const recentTransactions = [
  {
    id: "t1",
    date: "2027-01-06T00:00:00+07:00",
    description: "Member dues – January",
    amount: 2_400_000,
    kind: "income" as const,
  },
  {
    id: "t2",
    date: "2027-01-05T00:00:00+07:00",
    description: "Soldering consumables",
    amount: 450_000,
    kind: "expense" as const,
  },
  {
    id: "t3",
    date: "2027-01-04T00:00:00+07:00",
    description: "Printing – Open House banner",
    amount: 380_000,
    kind: "expense" as const,
  },
  {
    id: "t4",
    date: "2027-01-03T00:00:00+07:00",
    description: "Sponsorship contribution",
    amount: 900_000,
    kind: "income" as const,
  },
];

export const announcements: Announcement[] = [
  {
    id: "an1",
    title: "Period 2027 kick-off meeting",
    body: "All management and members are expected to attend. Bring your division's 2027 work plan draft.",
    publishedAt: "2027-01-05T08:00:00+07:00",
    audience: "All members",
  },
  {
    id: "an2",
    title: "Lab safety reminder",
    body: "Closed-toe shoes are mandatory in the workshop. Borrow equipment through the inventory system.",
    publishedAt: "2027-01-02T12:00:00+07:00",
    audience: "All members",
  },
];

export const recentActivity: ActivityLogEntry[] = [
  {
    id: "r1",
    actor: "Sekretaris",
    action: "uploaded document “Work Plan 2027 – draft”",
    at: "2027-01-06T11:05:00+07:00",
  },
  {
    id: "r2",
    actor: "Koordinator Software",
    action: "assigned 3 tasks in “Internal Training Series”",
    at: "2027-01-06T09:40:00+07:00",
  },
  { id: "r3", actor: "Bendahara", action: "recorded income “Member dues – January”", at: "2027-01-06T09:10:00+07:00" },
  {
    id: "r4",
    actor: "Wakil Ketua",
    action: "submitted event proposal “Open House Robotika”",
    at: "2027-01-03T09:45:00+07:00",
  },
];

export const letterStats = {
  incoming: 7,
  outgoing: 12,
  pendingApproval: 2,
  archived: 64,
  monthly: [
    { month: "Aug", incoming: 4, outgoing: 6 },
    { month: "Sep", incoming: 3, outgoing: 8 },
    { month: "Oct", incoming: 6, outgoing: 10 },
    { month: "Nov", incoming: 5, outgoing: 7 },
    { month: "Dec", incoming: 2, outgoing: 4 },
    { month: "Jan", incoming: 7, outgoing: 12 },
  ],
  byCategory: [
    { code: "SK", name: "Surat Keputusan", count: 5 },
    { code: "SU", name: "Surat Undangan", count: 9 },
    { code: "SPm", name: "Surat Permohonan", count: 4 },
    { code: "SPb", name: "Surat Pemberitahuan", count: 3 },
    { code: "SPp", name: "Surat Peminjaman", count: 2 },
    { code: "SPn", name: "Surat Pengantar", count: 1 },
  ],
};

export const administrativeDeadlines = [
  { id: "d1", title: "Submit 2027 work plan to faculty", dueAt: "2027-01-15T17:00:00+07:00" },
  { id: "d2", title: "Update organizational structure archive", dueAt: "2027-01-20T17:00:00+07:00" },
  { id: "d3", title: "Equipment borrowing permit renewal", dueAt: "2027-01-31T17:00:00+07:00" },
];

export const documentStats = { total: 148, thisMonth: 9, restricted: 21, awaitingReview: 3 };

export const myTasks: TaskItem[] = seedTasks.slice(0, 4);

export const divisionTasks: TaskItem[] = seedTasks;

export const myAttendanceHistory = [
  { id: "ah1", event: "General meeting – December", date: "2026-12-20T15:00:00+07:00", status: "Present" },
  { id: "ah2", event: "Software weekly session", date: "2026-12-17T16:00:00+07:00", status: "Present" },
  { id: "ah3", event: "Internal demo day", date: "2026-11-15T10:00:00+07:00", status: "Excused" },
  { id: "ah4", event: "Software weekly session", date: "2026-11-12T16:00:00+07:00", status: "Late" },
];

export interface ApplicantStage {
  key: string;
  label: string;
  state: "done" | "current" | "upcoming";
  note: string;
}

export const applicantPipeline: ApplicantStage[] = [
  { key: "registration", label: "Registration", state: "done", note: "Registration received." },
  { key: "interview", label: "Interview", state: "done", note: "Interview completed." },
  { key: "trial", label: "Trial period", state: "current", note: "Attend sessions and submit assignments." },
  { key: "exam", label: "Exam / evaluation", state: "upcoming", note: "Schedule will be announced." },
  { key: "decision", label: "Final decision", state: "upcoming", note: "Official acceptance decision." },
];

export const applicantSchedule = [
  { id: "as1", label: "Trial session 3 – Basics of sensors", at: "2027-01-12T16:00:00+07:00", kind: "Trial period" },
  { id: "as2", label: "Trial session 4 – Practical session", at: "2027-01-19T16:00:00+07:00", kind: "Trial period" },
];

export const applicantEvaluationItems = [
  { label: "Interview", state: "Completed" },
  { label: "Trial attendance", state: "In progress" },
  { label: "Trial assignments", state: "In progress" },
  { label: "Trial activeness", state: "In progress" },
  { label: "Exam", state: "Not yet scheduled" },
];

export const recruitmentStats = {
  applicants: 63,
  perDivision: [
    { division: "Software", count: 24 },
    { division: "Mechanical", count: 15 },
    { division: "Electrical", count: 14 },
    { division: "Kominfo", count: 10 },
  ],
};

export const budgetByDivision = [
  { division: "Software", allocated: 6_000_000, spent: 2_100_000 },
  { division: "Mechanical", allocated: 9_000_000, spent: 4_300_000 },
  { division: "Electrical", allocated: 7_500_000, spent: 3_200_000 },
  { division: "Kominfo", allocated: 4_000_000, spent: 1_050_000 },
];

export const myProfile = {
  division: "Electrical",
  joinedPeriod: "2026",
  attendanceRate: 88,
  tasksOpen: 3,
};
