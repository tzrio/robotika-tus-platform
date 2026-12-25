import type {
  ConfigChangeLog,
  KnowledgeArticle,
  ManagementPeriod,
  OrgPosition,
  OrganizationSettings,
  RoboticsProject,
} from "@/types";
import { mockPeriods } from "./portal";

/**
 * MOCK SEED DATA for Phase 3 Completion modules (Structure, Projects, Knowledge, Settings).
 * Clearly sample/mock data for UI development — NOT real organizational records.
 */

export const seedPeriods: ManagementPeriod[] = mockPeriods;

export const seedPositions: OrgPosition[] = [
  // Period 2027 (Active)
  { id: "pos-27-ketua", periodId: "p-2027", title: "Ketua", code: "KETUA", parentPositionId: null, divisionId: null, memberId: "m-001", sortOrder: 1 },
  { id: "pos-27-wakil", periodId: "p-2027", title: "Wakil Ketua", code: "WAKETU", parentPositionId: "pos-27-ketua", divisionId: null, memberId: "m-002", sortOrder: 2 },
  { id: "pos-27-sek", periodId: "p-2027", title: "Sekretaris", code: "SEK", parentPositionId: "pos-27-ketua", divisionId: null, memberId: "m-003", sortOrder: 3 },
  { id: "pos-27-bend", periodId: "p-2027", title: "Bendahara", code: "BEND", parentPositionId: "pos-27-ketua", divisionId: null, memberId: "m-004", sortOrder: 4 },
  { id: "pos-27-sw", periodId: "p-2027", title: "Koordinator Software", code: "K-SW", parentPositionId: "pos-27-wakil", divisionId: "div-software", memberId: "m-005", sortOrder: 5 },
  { id: "pos-27-mech", periodId: "p-2027", title: "Koordinator Mechanical", code: "K-MECH", parentPositionId: "pos-27-wakil", divisionId: "div-mechanical", memberId: "m-006", sortOrder: 6 },
  { id: "pos-27-elec", periodId: "p-2027", title: "Koordinator Electrical", code: "K-ELEC", parentPositionId: "pos-27-wakil", divisionId: "div-electrical", memberId: "m-007", sortOrder: 7 },
  { id: "pos-27-kom", periodId: "p-2027", title: "Koordinator Kominfo", code: "K-KOM", parentPositionId: "pos-27-wakil", divisionId: "div-kominfo", memberId: "m-008", sortOrder: 8 },
  // Period 2026 (Historical)
  { id: "pos-26-ketua", periodId: "p-2026", title: "Ketua", code: "KETUA", parentPositionId: null, divisionId: null, memberId: "m-011", sortOrder: 1 },
  { id: "pos-26-sw", periodId: "p-2026", title: "Koordinator Software", code: "K-SW", parentPositionId: "pos-26-ketua", divisionId: "div-software", memberId: "m-001", sortOrder: 2 },
];

export const projectCategories = [
  "Competition",
  "Research & Development",
  "Internal Development",
  "Community Project",
  "Innovation",
] as const;

export const seedProjects: RoboticsProject[] = [
  {
    id: "prj-001",
    periodId: "p-2027",
    name: "Autonomous Wheeled Robot v2 (Sample)",
    description: "Multi-division autonomous mobile robot platform integrating ROS 2 navigation, custom PCB power board, and aluminum chassis.",
    category: "Competition",
    divisionId: "div-software",
    divisionName: "Software",
    leaderMemberId: "m-005",
    leaderName: "Fajar Hidayat",
    teamMemberIds: ["m-005", "m-006", "m-007", "m-009"],
    startDate: "2027-01-05",
    targetDate: "2027-06-15",
    status: "active",
    progress: 45,
    priority: "high",
    budget: 8_500_000,
    repoUrl: "https://github.com/robotika-tus-example/amr-v2",
    documentationNote: "System architecture & wiring diagram stored in Knowledge Base.",
    milestones: [
      { id: "ms-1", title: "Chassis CAD freeze & BOM", dueOn: "2027-02-01", pic: "Bima Santoso", status: "completed", progress: 100, updatedAt: "2027-01-20T10:00:00+07:00" },
      { id: "ms-2", title: "Power distribution PCB rev1", dueOn: "2027-03-01", pic: "Siti Nurhaliza", status: "in_progress", progress: 50, updatedAt: "2027-01-22T14:00:00+07:00" },
      { id: "ms-3", title: "ROS 2 Nav2 SLAM integration", dueOn: "2027-04-15", pic: "Fajar Hidayat", status: "not_started", progress: 0, updatedAt: "2027-01-10T09:00:00+07:00" },
    ],
    activityLog: [
      { id: "act-1", actor: "Fajar Hidayat", note: "Created project workspace and initial milestones", at: "2027-01-05T10:00:00+07:00" },
      { id: "act-2", actor: "Bima Santoso", note: "Marked Chassis CAD freeze as completed", at: "2027-01-20T10:00:00+07:00" },
    ],
  },
  {
    id: "prj-002",
    periodId: "p-2027",
    name: "Line Follower Training Kit (Sample)",
    description: "Standardized modular line follower kit used for recruitment trial period and campus workshops.",
    category: "Internal Development",
    divisionId: "div-electrical",
    divisionName: "Electrical",
    leaderMemberId: "m-007",
    leaderName: "Siti Nurhaliza",
    teamMemberIds: ["m-007", "m-010"],
    startDate: "2027-01-10",
    targetDate: "2027-03-30",
    status: "planning",
    progress: 15,
    priority: "medium",
    budget: 2_500_000,
    milestones: [
      { id: "ms-4", title: "Sensor array schematic", dueOn: "2027-02-10", pic: "Putri Anggraini", status: "in_progress", progress: 30, updatedAt: "2027-01-15T11:00:00+07:00" },
    ],
    activityLog: [
      { id: "act-3", actor: "Siti Nurhaliza", note: "Initialized training kit specification", at: "2027-01-10T11:00:00+07:00" },
    ],
  },
];

export const knowledgeCategories = [
  "Technical Documentation",
  "Tutorials",
  "Research",
  "Competition Documentation",
  "SOP",
  "Administrative Guidelines",
  "Training Materials",
] as const;

export const seedKnowledgeArticles: KnowledgeArticle[] = [
  {
    id: "kb-001",
    slug: "ros2-humble-workspace-setup",
    title: "ROS 2 Humble Workspace Setup Guide (Sample)",
    summary: "Standard setup procedure for Ubuntu 22.04, colcon build, and serial permissions for Software division members.",
    content:
      "# Overview\nThis guide covers installing ROS 2 Humble and configuring a clean colcon workspace.\n\n## Steps\n- Install Ubuntu 22.04 LTS\n- Source `/opt/ros/humble/setup.bash`\n- Add your user to the `dialout` group for STM32/Arduino serial access\n- Build packages with `colcon build --symlink-install`",
    category: "Tutorials",
    authorMemberId: "m-005",
    authorName: "Fajar Hidayat",
    divisionId: "div-software",
    divisionName: "Software",
    projectId: "prj-001",
    tags: ["ros2", "ubuntu", "onboarding"],
    status: "published",
    createdAt: "2027-01-04T09:00:00+07:00",
    updatedAt: "2027-01-06T15:30:00+07:00",
    revisions: [
      {
        id: "rev-1",
        editedBy: "Fajar Hidayat",
        editedAt: "2027-01-06T15:30:00+07:00",
        summary: "Added dialout group step for USB serial permissions",
        previousTitle: "ROS 2 Humble Workspace Setup Guide (Sample)",
        previousContent: "# Overview\nInitial draft of ROS 2 Humble setup.",
      },
    ],
  },
  {
    id: "kb-002",
    slug: "lipo-battery-safety-sop",
    title: "LiPo Battery Charging & Storage SOP (Sample)",
    summary: "Mandatory workshop safety rules for 3S/4S LiPo packs, fireproof bags, and balance charging.",
    content:
      "# Safety Rules\n1. Never charge LiPo batteries unattended.\n2. Always use a fireproof LiPo bag.\n3. Store packs at 3.8V/cell when unused for more than 3 days.\n4. Retire any puffed or damaged pack immediately.",
    category: "SOP",
    authorMemberId: "m-007",
    authorName: "Siti Nurhaliza",
    divisionId: "div-electrical",
    divisionName: "Electrical",
    projectId: null,
    tags: ["safety", "lipo", "workshop"],
    status: "published",
    createdAt: "2027-01-02T11:00:00+07:00",
    updatedAt: "2027-01-02T11:00:00+07:00",
    revisions: [],
  },
  {
    id: "kb-003",
    slug: "letter-numbering-admin-guide",
    title: "Administrative Letter Numbering Guide (Sample)",
    summary: "How to draft, submit for approval, and issue official Robotika TUS correspondence.",
    content:
      "# Letter Categories\n- SK / 01: Surat Keputusan\n- SU / 02: Surat Undangan\n- SPm / 03: Surat Permohonan\n- SPb / 04: Surat Pemberitahuan\n- SPp / 05: Surat Peminjaman\n- SPn / 06: Surat Pengantar\n\nSequences reset annually and issued numbers are never reused.",
    category: "Administrative Guidelines",
    authorMemberId: "m-003",
    authorName: "Aulia Rahma",
    divisionId: "div-kominfo",
    divisionName: "Kominfo",
    projectId: null,
    tags: ["administration", "letters"],
    status: "in_review",
    createdAt: "2027-01-05T13:00:00+07:00",
    updatedAt: "2027-01-05T13:00:00+07:00",
    revisions: [],
  },
];

export const seedOrgSettings: OrganizationSettings = {
  organizationName: "Robotika TUS",
  institution: "Telkom University Surabaya",
  description: "Student robotics organization of Telkom University Surabaya.",
  contactEmail: "contact@robotika-tus.example",
  contactAddress: "Telkom University Surabaya, Surabaya, East Java, Indonesia",
  letterNumberFormat: "{seq}/{code}/{num}/ROBOTIKA-TUS/{year}",
  letterResetYear: 2027,
  letterSignerTitle: "Ketua Robotika TUS",
  recruitmentStatus: "announced_not_open",
  currency: "IDR",
  compactDensity: true,
};

export const seedConfigHistory: ConfigChangeLog[] = [];
