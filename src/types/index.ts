/** Shared domain types. Keep in sync with docs/DATABASE_DESIGN.md. */

export type RoleKey =
  | "super_admin"
  | "ketua"
  | "wakil_ketua"
  | "sekretaris"
  | "bendahara"
  | "koordinator_divisi"
  | "pengurus"
  | "anggota"
  | "applicant";

export interface ManagementPeriod {
  id: string;
  name: string;
  status: "active" | "archived" | "planned";
  startsOn: string;
  endsOn: string;
}

export interface Division {
  id: string;
  slug: string;
  name: string;
  /** Short code used in labels, e.g. "DIV-01". */
  code: string;
  tagline: string;
  description: string;
  responsibilities: string[];
  expertise: string[];
  coordinator: string;
  memberCount: number;
  sortOrder: number;
  isActive?: boolean;
}

export type MemberStatus = "active" | "alumni" | "inactive" | "resigned";

export interface MemberPeriodRecord {
  periodId: string;
  periodName: string;
  divisionId: string;
  divisionName: string;
  /** Organizational position (separate from system account role). */
  position: string;
  status: MemberStatus;
}

export interface Member {
  id: string;
  memberNo: string;
  fullName: string;
  nim: string;
  email: string;
  phone: string;
  studyProgram: string;
  intakeYear: number;
  /** System account role — separate from organizational position. */
  accountRole: RoleKey;
  status: MemberStatus;
  joinedPeriodId: string;
  /** Current period assignment */
  divisionId: string;
  divisionName: string;
  position: string;
  history: MemberPeriodRecord[];
}

export type EventStatus = "draft" | "planned" | "ongoing" | "completed" | "cancelled";

export interface EventParticipant {
  memberId: string;
  memberName: string;
  divisionName: string;
  role: "Participant" | "Committee" | "Speaker";
}

export interface EventDocItem {
  id: string;
  title: string;
  url: string;
  type: "Minutes" | "Photos" | "Report" | "Slides";
  addedAt: string;
}

export interface OrgEvent {
  id: string;
  periodId: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt?: string;
  location: string;
  isOnline?: boolean;
  division: string | null;
  status: EventStatus;
  pic: string;
  participants: EventParticipant[];
  documentation: EventDocItem[];
}

export type AttendanceStatus = "present" | "late" | "excused" | "absent" | "online_exception";

export interface AttendanceRecord {
  id: string;
  eventId: string;
  memberId: string;
  status: AttendanceStatus;
  checkedInAt?: string;
  note?: string;
  recordedBy: string;
}

export type ProgramStatus = "planned" | "active" | "completed" | "archived";

export interface Program {
  id: string;
  periodId: string;
  name: string;
  description: string;
  division: string | null;
  pic: string;
  status: ProgramStatus;
  startsOn: string;
  endsOn: string;
}

export type TaskStatus =
  | "not_started"
  | "in_progress"
  | "submitted"
  | "under_review"
  | "revision_required"
  | "completed";

export type TaskPriority = "low" | "medium" | "high";

export interface TaskSubmission {
  id: string;
  submittedBy: string;
  submittedAt: string;
  content: string;
  link?: string;
  reviewStatus: "pending" | "approved" | "revision_required";
  reviewer?: string;
  reviewNote?: string;
  reviewedAt?: string;
}

export interface TaskItem {
  id: string;
  programId: string;
  title: string;
  description?: string;
  program: string;
  dueAt: string;
  status: TaskStatus;
  priority?: TaskPriority;
  assignee?: string;
  assigneeId?: string;
  division?: string;
  submissions?: TaskSubmission[];
}

export interface ApprovalItem {
  id: string;
  kind: "Letter" | "Budget" | "Event proposal" | "Document";
  title: string;
  requestedBy: string;
  requestedAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  publishedAt: string;
  audience: string;
}

export interface ActivityLogEntry {
  id: string;
  actor: string;
  action: string;
  at: string;
}

export interface PublicNewsItem {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string[];
  author: string;
  category: string;
  publishedAt: string;
  featured?: boolean;
  isSample?: boolean;
}

export interface PublicActivity {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  date: string;
  location: string;
  type: string;
  division: string | null;
  upcoming: boolean;
  gallery: { id: string; caption: string; label: string }[];
  isSample?: boolean;
}

export interface PublicAchievement {
  id: string;
  slug: string;
  title: string;
  competitionName: string;
  category: string;
  level: string;
  result: string;
  year: number;
  teamName: string;
  division: string;
  description: string;
  documentation: { label: string; note: string }[];
  isSample?: boolean;
}

export interface AboutProfileData {
  organizationName: string;
  institution: string;
  period: string;
  introduction: string;
  backgroundPlaceholder: string;
  visionPlaceholder: string;
  missionsPlaceholder: string[];
  values: { title: string; description: string }[];
  structureOverview: { position: string; scope: string; holderNote: string }[];
}

export interface PublicRecruitmentConfig {
  batchName: string;
  /** Configurable status: never fabricate an open date or deadline. */
  status: "announced_not_open" | "open" | "closed";
  statusLabel: string;
  announcement: string;
  introduction: string;
  requirements: string[];
  stages: { step: number; title: string; description: string }[];
  timelineNote: string;
  faqs: { question: string; answer: string }[];
}

/* ---------- Documents ---------- */
export type DocumentStatus = "draft" | "active" | "archived";
export type DocumentVisibility = "public" | "members" | "division" | "restricted";

export interface OrgDocument {
  id: string;
  periodId: string;
  title: string;
  category: string;
  description: string;
  owner: string;
  division: string | null;
  visibility: DocumentVisibility;
  status: DocumentStatus;
  fileName: string;
  fileType: string;
  fileSizeKb: number;
  version: number;
  updatedAt: string;
}

/* ---------- Letters ---------- */
export type LetterCategoryCode = "SK" | "SU" | "SPm" | "SPb" | "SPp" | "SPn";
export type LetterStatus = "draft" | "pending_approval" | "approved" | "rejected" | "issued" | "archived" | "void";
export type LetterSignatureStatus = "unsigned" | "pending" | "signed";

export interface LetterCategoryConfig {
  code: LetterCategoryCode;
  numericCode: string;
  name: string;
}

export interface LetterSequence {
  year: number;
  categoryCode: LetterCategoryCode;
  lastNumber: number;
}

export interface OrgLetter {
  id: string;
  periodId: string;
  direction: "outgoing" | "incoming";
  categoryCode: LetterCategoryCode;
  subject: string;
  recipient: string;
  sender: string;
  body: string;
  status: LetterStatus;
  signatureStatus: LetterSignatureStatus;
  /** Assigned only upon issuance; never reused. */
  issuedNumber: string | null;
  issuedYear: number | null;
  sequenceNo: number | null;
  createdBy: string;
  createdAt: string;
  approvedBy?: string;
  approvedAt?: string;
}

/* ---------- Finance ---------- */
export type TransactionKind = "income" | "expense";

export interface FinancialTransaction {
  id: string;
  periodId: string;
  kind: TransactionKind;
  category: string;
  amount: number;
  date: string;
  description: string;
  division: string | null;
  receiptName?: string;
  recordedBy: string;
  status: "pending" | "approved" | "rejected";
}

export interface BudgetAllocation {
  id: string;
  periodId: string;
  name: string;
  division: string | null;
  allocated: number;
  status: "active" | "closed";
}

/* ---------- Inventory ---------- */
export type InventoryCondition = "available" | "borrowed" | "damaged" | "under_maintenance";

export interface InventoryItem {
  id: string;
  code: string;
  name: string;
  category: string;
  quantityTotal: number;
  quantityAvailable: number;
  condition: InventoryCondition;
  location: string;
  notes?: string;
}

export interface InventoryLoan {
  id: string;
  itemId: string;
  itemName: string;
  itemCode: string;
  quantity: number;
  borrowerName: string;
  borrowerDivision: string;
  purpose: string;
  borrowedAt: string;
  dueAt: string;
  returnedAt?: string;
  status: "borrowed" | "returned";
  conditionOnReturn?: string;
}

/* ---------- Recruitment ---------- */
export type RecruitmentStage =
  | "registered"
  | "interview"
  | "trial"
  | "exam"
  | "decision"
  | "accepted"
  | "rejected"
  | "withdrawn";

export interface RecruitmentScoringConfig {
  /** Interview weight is confirmed at 20%. */
  interviewWeight: number;
  /** Remaining weights are configurable and may be null until confirmed by the organization. */
  trialAttendanceWeight: number | null;
  trialAssignmentWeight: number | null;
  trialActivenessWeight: number | null;
  examWeight: number | null;
  bonusPointsPerActivity: number;
  /** Passing grade configurable per division (null = not yet finalized). */
  passingGradesByDivision: Record<string, number | null>;
}

export interface ApplicantBonusEntry {
  id: string;
  meetingTitle: string;
  points: number;
  note: string;
  awardedAt: string;
}

export interface RecruitmentApplicant {
  id: string;
  batchName: string;
  fullName: string;
  nim: string;
  email: string;
  phone: string;
  studyProgram: string;
  intakeYear: number;
  preferredDivisionId: string;
  preferredDivisionName: string;
  secondChoiceDivisionName?: string;
  stage: RecruitmentStage;
  registeredAt: string;
  interviewScheduledAt?: string;
  /** Four interview questions, each 1–5. */
  interviewScores: [number | null, number | null, number | null, number | null];
  interviewNotes?: string;
  /** Trial period evaluation (0–100 each when recorded). */
  trialAttendanceScore: number | null;
  trialAbsenceCount: number;
  trialOnlineExceptionCount: number;
  trialAssignmentScore: number | null;
  trialActivenessScore: number | null;
  /** Exam score (0–100). */
  examScore: number | null;
  /** Additional points for qualifying meeting participation. */
  bonusPoints: ApplicantBonusEntry[];
  /** Official decision fields — applicant is NOT a member until accepted & transferred. */
  decision?: "accepted" | "rejected";
  decidedBy?: string;
  decidedAt?: string;
  decisionNote?: string;
  transferredToMemberId?: string;
}

/* ---------- Organizational Structure ---------- */
export interface OrgPosition {
  id: string;
  periodId: string;
  title: string;
  code: string;
  parentPositionId: string | null;
  divisionId: string | null;
  memberId: string | null;
  sortOrder: number;
}

/* ---------- Robotics Projects ---------- */
export type ProjectStatus = "planning" | "active" | "on_hold" | "completed" | "cancelled";
export type ProjectPriority = "low" | "medium" | "high";

export interface ProjectMilestone {
  id: string;
  title: string;
  dueOn: string;
  pic: string;
  status: "not_started" | "in_progress" | "completed";
  progress: number;
  updatedAt: string;
}

export interface RoboticsProject {
  id: string;
  periodId: string;
  name: string;
  description: string;
  category: string;
  divisionId: string | null;
  divisionName: string;
  leaderMemberId: string;
  leaderName: string;
  teamMemberIds: string[];
  startDate: string;
  targetDate: string;
  actualDate?: string;
  status: ProjectStatus;
  progress: number;
  priority: ProjectPriority;
  budget?: number;
  repoUrl?: string;
  documentationNote?: string;
  milestones: ProjectMilestone[];
  activityLog: { id: string; note: string; at: string; actor: string }[];
}

/* ---------- Knowledge Base ---------- */
export type KnowledgeStatus = "draft" | "in_review" | "published" | "archived";

export interface KnowledgeRevision {
  id: string;
  editedBy: string;
  editedAt: string;
  summary: string;
  previousTitle: string;
  previousContent: string;
}

export interface KnowledgeArticle {
  id: string;
  slug: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  authorMemberId: string;
  authorName: string;
  divisionId: string | null;
  divisionName: string;
  projectId?: string | null;
  tags: string[];
  status: KnowledgeStatus;
  createdAt: string;
  updatedAt: string;
  revisions: KnowledgeRevision[];
}

/* ---------- Settings & Config History ---------- */
export interface OrganizationSettings {
  organizationName: string;
  institution: string;
  description: string;
  contactEmail: string;
  contactAddress: string;
  letterNumberFormat: string;
  letterResetYear: number;
  letterSignerTitle: string;
  recruitmentStatus: "announced_not_open" | "open" | "closed";
  currency: "IDR";
  compactDensity: boolean;
}

export interface ConfigChangeLog {
  id: string;
  section: string;
  actor: string;
  changedAt: string;
  summary: string;
  before: string;
  after: string;
}
