import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: {
    default: "Robotika TUS — Telkom University Surabaya",
    template: "%s · Robotika TUS",
  },
  description:
    "Robotika TUS is the robotics student organization of Telkom University Surabaya: Software, Mechanical, Electrical and Kominfo divisions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full">
      <body className="flex min-h-full flex-col">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
