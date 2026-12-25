import {
  BarChart3,
  BookOpen,
  Boxes,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Cpu,
  FileText,
  LayoutDashboard,
  ListChecks,
  Mail,
  Settings,
  UserPlus,
  UserRound,
  Users,
  Wallet,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/lib/rbac/permissions";

export interface PortalNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  permission: Permission;
  /** One-line purpose shown on the module placeholder and in search. */
  summary: string;
  /** Features planned for the module (shown while the module is not yet built). */
  planned: string[];
  /** Whether the module UI is implemented. */
  implemented: boolean;
  /** Hide from sidebar (still routable/searchable). */
  hidden?: boolean;
}

export interface PortalNavGroup {
  label: string;
  items: PortalNavItem[];
}

export const portalNav: PortalNavGroup[] = [
  {
    label: "Overview",
    items: [
      {
        label: "Dashboard",
        href: "/portal",
        icon: LayoutDashboard,
        permission: "dashboard.read",
        summary: "Role-based operational overview.",
        planned: [],
        implemented: true,
      },
    ],
  },
  {
    label: "Organization",
    items: [
      {
        label: "Members",
        href: "/portal/members",
        icon: Users,
        permission: "members.read",
        summary: "Member directory, profiles, status and membership history.",
        planned: [
          "Member directory with search and filters",
          "Member profiles",
          "Division and position assignment",
          "Membership history per period",
        ],
        implemented: true,
      },
      {
        label: "Divisions",
        href: "/portal/divisions",
        icon: Building2,
        permission: "divisions.read",
        summary: "Configurable divisions, coordinators and progress.",
        planned: [
          "Division directory and details",
          "Coordinator information",
          "Member lists",
          "Division activities and program progress",
        ],
        implemented: true,
      },
      {
        label: "Structure",
        href: "/portal/structure",
        icon: Workflow,
        permission: "structure.read",
        summary: "Organizational chart and leadership history.",
        planned: ["Organizational chart", "Position hierarchy", "Management periods", "Historical structures"],
        implemented: true,
      },
    ],
  },
  {
    label: "Operations",
    items: [
      {
        label: "Events",
        href: "/portal/events",
        icon: CalendarDays,
        permission: "events.read",
        summary: "Plan events, assign PICs and track participation.",
        planned: ["Event creation and calendar", "PIC assignment", "Participant lists", "Documentation and reports"],
        implemented: true,
      },
      {
        label: "Attendance",
        href: "/portal/attendance",
        icon: ClipboardCheck,
        permission: "attendance.read",
        summary: "Event-based attendance and reports.",
        planned: ["Attendance recording per event", "Member attendance history", "Attendance reports"],
        implemented: true,
      },
      {
        label: "Tasks & Programs",
        href: "/portal/tasks",
        icon: ListChecks,
        permission: "tasks.read",
        summary: "Programs, task assignment, submission and review.",
        planned: [
          "Program creation",
          "Task assignment with deadlines",
          "Submission, review and revision workflow",
          "Progress tracking",
        ],
        implemented: true,
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        label: "Documents",
        href: "/portal/documents",
        icon: FileText,
        permission: "documents.read",
        summary: "Document repository with access control and history.",
        planned: [
          "Repository with categories and search",
          "Upload and document details",
          "Access permissions",
          "Document history",
        ],
        implemented: true,
      },
      {
        label: "Letters",
        href: "/portal/letters",
        icon: Mail,
        permission: "letters.read",
        summary: "Letter creation, numbering, approval and archive.",
        planned: [
          "Letter templates and categories (SK, SU, SPm, SPb, SPp, SPn)",
          "Annual-reset numbering with unique issued numbers",
          "Approval and signature status",
          "PDF preview and archive",
        ],
        implemented: true,
      },
      {
        label: "Finance",
        href: "/portal/finance",
        icon: Wallet,
        permission: "finance.read",
        summary: "Income, expenses, budgets and reports.",
        planned: [
          "Financial dashboard",
          "Income and expense records",
          "Budget allocation",
          "Receipt attachments and reports",
        ],
        implemented: true,
      },
      {
        label: "Inventory",
        href: "/portal/inventory",
        icon: Boxes,
        permission: "inventory.read",
        summary: "Items, borrowing, returns and condition tracking.",
        planned: [
          "Inventory directory and item details",
          "Borrowing and returns",
          "Item condition",
          "Inventory reports",
        ],
        implemented: true,
      },
    ],
  },
  {
    label: "Talent",
    items: [
      {
        label: "Recruitment",
        href: "/portal/recruitment",
        icon: UserPlus,
        permission: "recruitment.read",
        summary: "Applicants, interviews, trial period and evaluation.",
        planned: [
          "Applicant pipeline",
          "Interview scoring (4 questions, 1–5 each)",
          "Trial period and exam evaluation",
          "Configurable scoring rules and final decision",
        ],
        implemented: true,
      },
    ],
  },
  {
    label: "Engineering",
    items: [
      {
        label: "Projects",
        href: "/portal/projects",
        icon: Cpu,
        permission: "projects.read",
        summary: "Robotics projects, milestones and technical files.",
        planned: [
          "Project directory",
          "Members and division assignment",
          "Milestones and progress",
          "Technical documentation and history",
        ],
        implemented: true,
      },
      {
        label: "Knowledge Base",
        href: "/portal/knowledge",
        icon: BookOpen,
        permission: "knowledge.read",
        summary: "Technical documentation, tutorials and guides.",
        planned: ["Articles and tutorials", "Learning materials", "Search", "Project references"],
        implemented: true,
      },
    ],
  },
  {
    label: "Insight",
    items: [
      {
        label: "Analytics",
        href: "/portal/analytics",
        icon: BarChart3,
        permission: "analytics.read",
        summary: "Organizational reports and performance analytics.",
        planned: [
          "Member and attendance analytics",
          "Program and division performance",
          "Financial summaries",
          "Recruitment statistics",
        ],
        implemented: true,
      },
    ],
  },
  {
    label: "System",
    items: [
      {
        label: "Settings",
        href: "/portal/settings",
        icon: Settings,
        permission: "settings.read",
        summary: "Organization, periods, divisions and scoring configuration.",
        planned: [
          "Management periods",
          "Division and position configuration",
          "Letter and recruitment configuration",
          "Roles and permissions",
        ],
        implemented: true,
      },
      {
        label: "My profile",
        href: "/portal/profile",
        icon: UserRound,
        permission: "dashboard.read",
        summary: "Your personal profile and account settings.",
        planned: ["Personal information", "Membership history", "Password and security"],
        implemented: false,
        hidden: true,
      },
    ],
  },
];

export const allPortalItems: PortalNavItem[] = portalNav.flatMap((g) => g.items);

export function findNavItem(href: string) {
  return allPortalItems.find((i) => i.href === href);
}
