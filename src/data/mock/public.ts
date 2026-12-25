import type {
  AboutProfileData,
  PublicAchievement,
  PublicActivity,
  PublicNewsItem,
  PublicRecruitmentConfig,
} from "@/types";

/**
 * MOCK / PLACEHOLDER PUBLIC CONTENT.
 * Entries marked as Sample or Placeholder are demonstration data only.
 * They are NOT verified historical records, competition results, or official
 * announcements and must be replaced via the RMS Content Management flow in Phase 4.
 */

export const mockAboutProfile: AboutProfileData = {
  organizationName: "Robotika TUS",
  institution: "Telkom University Surabaya",
  period: "2027",
  introduction:
    "Robotika TUS is the robotics student organization of Telkom University Surabaya. It brings together students across Software, Mechanical, Electrical, and Kominfo divisions to build robotic systems and manage sustainable engineering operations.",
  backgroundPlaceholder:
    "[Placeholder — Official organization history and founding year to be confirmed by Robotika TUS leadership before publication.]",
  visionPlaceholder:
    "[Placeholder — Official Vision statement for Management Period 2027 to be confirmed by leadership.]",
  missionsPlaceholder: [
    "[Placeholder] Develop student engineering competence in software, mechanical, and electrical robotics.",
    "[Placeholder] Maintain structured organizational management and documentation across management periods.",
    "[Placeholder] Foster collaborative robotics projects and technical knowledge sharing on campus.",
  ],
  values: [
    { title: "Engineering Rigor", description: "Design, test, measure, and document — treating every build as real engineering." },
    { title: "Cross-Division Integration", description: "Software, mechanical, electrical, and Kominfo work as one unified system." },
    { title: "Continuity", description: "Preserve knowledge, records, and processes for future generations of management." },
    { title: "Accountability", description: "Transparent operations across attendance, tasks, correspondence, and treasury." },
  ],
  structureOverview: [
    { position: "Ketua", scope: "Organization leadership & strategic direction", holderNote: "Period 2027 (configurable via RMS)" },
    { position: "Wakil Ketua", scope: "Internal coordination & program oversight", holderNote: "Period 2027 (configurable via RMS)" },
    { position: "Sekretaris", scope: "Administration, documents & correspondence", holderNote: "Period 2027 (configurable via RMS)" },
    { position: "Bendahara", scope: "Financial management & budgeting", holderNote: "Period 2027 (configurable via RMS)" },
    { position: "Koordinator Divisi", scope: "Software, Mechanical, Electrical, Kominfo", holderNote: "4 configurable divisions" },
  ],
};

export const mockPublicRecruitment: PublicRecruitmentConfig = {
  batchName: "Batch 2027",
  status: "announced_not_open",
  statusLabel: "Schedule to be announced",
  announcement:
    "Recruitment registration dates and deadlines for Period 2027 are configurable and will be published here once officially confirmed by the committee.",
  introduction:
    "Robotika TUS welcomes Telkom University Surabaya students who want to learn, build, and collaborate across robotics engineering and organizational management. Applicants follow a structured selection process and become official members only after the final acceptance decision.",
  requirements: [
    "Active student of Telkom University Surabaya.",
    "Committed to attending division training, trial period sessions, and project work.",
    "Willing to follow the full recruitment workflow (Registration, Interview, Trial Period, Exam/Evaluation).",
    "[Placeholder — Additional official requirements to be confirmed by the 2027 recruitment committee.]",
  ],
  stages: [
    { step: 1, title: "Registration", description: "Submit applicant details and preferred division through the registration form." },
    { step: 2, title: "Interview", description: "Structured 4-question interview (scored 1–5 each, contributing 20% of total evaluation)." },
    { step: 3, title: "Trial Period", description: "Hands-on division sessions evaluating attendance, assignments, and discussion activeness." },
    { step: 4, title: "Exam / Evaluation", description: "Division evaluation and exam; qualifying meeting participation may earn additional points." },
    { step: 5, title: "Final Decision", description: "Official acceptance decision based on division-specific passing grades and needs." },
    { step: 6, title: "Official Membership", description: "Accepted applicants are officially transferred into active membership." },
  ],
  timelineNote:
    "Exact dates for registration, interviews, trial sessions, and exams are not invented here and will be configured by the committee.",
  faqs: [
    {
      question: "Do I become an active member immediately after registering?",
      answer: "No. Applicants remain in the recruitment pipeline until the official final acceptance decision is recorded.",
    },
    {
      question: "Is prior robotics experience required?",
      answer: "No. Each division runs onboarding and trial-period training; commitment and willingness to learn are evaluated throughout the process.",
    },
    {
      question: "Can I participate in the trial period online?",
      answer: "In-person participation is the standard mode. Online participation is treated only as a special exception.",
    },
    {
      question: "Are passing grades the same for every division?",
      answer: "No. Passing grades are configurable per division according to each division's recruitment needs.",
    },
  ],
};

export const mockNews: PublicNewsItem[] = [
  {
    id: "n1",
    slug: "recruitment-2027-opening-soon",
    title: "Recruitment 2027: what to expect from registration to final decision",
    excerpt:
      "A walkthrough of the stages: registration, interview, trial period, evaluation and the official acceptance decision.",
    body: [
      "Robotika TUS conducts recruitment through a structured multi-stage process designed to introduce prospective members to our engineering workflow before official membership begins.",
      "Every applicant starts at Registration, followed by a 4-question Interview (contributing 20% of the evaluation), a hands-on Trial Period (attendance, assignments, and discussion activeness), and an Exam/Evaluation stage.",
      "Official registration dates and division-specific passing grades will be published on the Recruitment page once finalized by the 2027 committee.",
    ],
    author: "Kominfo · Robotika TUS",
    category: "Recruitment",
    publishedAt: "2026-12-15T08:00:00+07:00",
    featured: true,
    isSample: true,
  },
  {
    id: "n2",
    slug: "workshop-embedded-basics",
    title: "Sample: Embedded systems basics workshop open to all students",
    excerpt: "Placeholder article announcing a beginner-friendly hands-on session on microcontrollers.",
    body: [
      "[Sample demonstration article] This placeholder entry demonstrates how technical workshop announcements appear in the public news section.",
      "In Phase 4, published announcements will be authored and managed directly from the Robotika Management System (RMS).",
    ],
    author: "Software & Electrical (Sample)",
    category: "Announcement",
    publishedAt: "2026-12-08T09:00:00+07:00",
    isSample: true,
  },
  {
    id: "n3",
    slug: "workshop-cad-fundamentals",
    title: "Sample: CAD fundamentals for mechanical prototyping",
    excerpt: "Placeholder article about an internal training on parametric design for robot chassis.",
    body: [
      "[Sample demonstration article] Covers parametric sketches, assembly constraints, and preparing parts for 3D printing and fabrication.",
      "Replace this sample entry with verified training recaps once official content is ready.",
    ],
    author: "Mechanical Division (Sample)",
    category: "Training",
    publishedAt: "2026-11-27T09:00:00+07:00",
    isSample: true,
  },
];

export const mockActivities: PublicActivity[] = [
  {
    id: "a1",
    slug: "open-house-2027",
    title: "Sample: Robotika Open House",
    summary: "An introduction to the organization, divisions and ongoing projects, with live demonstrations.",
    description:
      "[Sample demonstration activity] Open House introduces Telkom University Surabaya students to Robotika TUS divisions, workshop facilities, and robotics demonstrations.",
    date: "2027-01-24T09:00:00+07:00",
    location: "Telkom University Surabaya",
    type: "Open House",
    division: null,
    upcoming: true,
    gallery: [
      { id: "g1", label: "FIG-01", caption: "Placeholder: Robot demonstration booth" },
      { id: "g2", label: "FIG-02", caption: "Placeholder: Division Q&A session" },
    ],
    isSample: true,
  },
  {
    id: "a2",
    slug: "line-follower-training",
    title: "Sample: Line follower build training",
    summary: "A hands-on session covering sensors, motor drivers and control basics.",
    description:
      "[Sample demonstration activity] Practical training combining Electrical sensor arrays, Mechanical chassis mounting, and Software PID control.",
    date: "2027-02-07T13:00:00+07:00",
    location: "Robotics Laboratory",
    type: "Training",
    division: "Electrical",
    upcoming: true,
    gallery: [
      { id: "g3", label: "FIG-01", caption: "Placeholder: Sensor array wiring bench" },
    ],
    isSample: true,
  },
  {
    id: "a3",
    slug: "internal-demo-day",
    title: "Sample: Internal project demo day",
    summary: "Divisions present current project progress and receive feedback from the management team.",
    description:
      "[Sample demonstration activity] Completed internal milestone review where each division demonstrates prototypes and documents lessons learned.",
    date: "2026-11-15T10:00:00+07:00",
    location: "Telkom University Surabaya",
    type: "Internal",
    division: "Software",
    upcoming: false,
    gallery: [
      { id: "g4", label: "FIG-01", caption: "Placeholder: Subsystem integration demo" },
      { id: "g5", label: "FIG-02", caption: "Placeholder: Technical review notes" },
    ],
    isSample: true,
  },
];

export const mockAchievements: PublicAchievement[] = [
  {
    id: "ac1",
    slug: "sample-competition-participation",
    title: "Sample: Competition participation entry",
    competitionName: "[Placeholder Competition Name]",
    category: "Autonomous Robotics",
    level: "Regional",
    result: "Participant (Sample)",
    year: 2026,
    teamName: "Team Placeholder A",
    division: "Software",
    description:
      "[Placeholder] This sample entry demonstrates the structure for verified competition achievements. Do not treat this as an actual historical result.",
    documentation: [
      { label: "Certificate / Proof", note: "Pending verified upload from RMS" },
      { label: "Technical Summary", note: "Pending verified documentation" },
    ],
    isSample: true,
  },
  {
    id: "ac2",
    slug: "sample-project-showcase",
    title: "Sample: Project showcase entry",
    competitionName: "[Placeholder Campus Expo]",
    category: "Mechanical & Prototyping",
    level: "Campus",
    result: "Showcase (Sample)",
    year: 2026,
    teamName: "Team Placeholder B",
    division: "Mechanical",
    description:
      "[Placeholder] Demonstrates how campus robotics project showcases and awards are archived and presented publicly.",
    documentation: [
      { label: "Project Documentation", note: "Pending verified upload from RMS" },
    ],
    isSample: true,
  },
];
