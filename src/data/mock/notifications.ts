export interface MockNotification {
  id: string;
  title: string;
  body: string;
  at: string;
  href: string;
  read: boolean;
}

/** MOCK notifications for UI development. */
export const mockNotifications: MockNotification[] = [
  {
    id: "nt1",
    title: "Task needs revision",
    body: "“Write onboarding checklist” was returned with comments.",
    at: "2027-01-06T10:15:00+07:00",
    href: "/portal/tasks",
    read: false,
  },
  {
    id: "nt2",
    title: "Approval requested",
    body: "Surat Peminjaman – Lab Elektro is waiting for approval.",
    at: "2027-01-05T10:20:00+07:00",
    href: "/portal/letters",
    read: false,
  },
  {
    id: "nt3",
    title: "New announcement",
    body: "Period 2027 kick-off meeting.",
    at: "2027-01-05T08:00:00+07:00",
    href: "/portal",
    read: false,
  },
  {
    id: "nt4",
    title: "Event reminder",
    body: "General meeting starts on 10 Jan, 15:00.",
    at: "2027-01-04T17:00:00+07:00",
    href: "/portal/events",
    read: true,
  },
];
