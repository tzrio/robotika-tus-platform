import type { Division } from "@/types";

/**
 * MOCK DATA — Division configuration.
 * In Phase 4 this comes from the `divisions` table so divisions can be
 * added/changed without touching source code. Descriptions summarise the
 * responsibilities supplied by the organization.
 */
export const mockDivisions: Division[] = [
  {
    id: "div-software",
    slug: "software",
    name: "Software",
    code: "DIV-01",
    tagline: "Code that moves machines.",
    description:
      "The Software division builds the programs that make robots perceive, decide and act — from embedded firmware to vision pipelines and system integration.",
    responsibilities: [
      "Programming and software development",
      "Embedded programming",
      "Robotics algorithms",
      "Computer vision",
      "System integration",
    ],
    expertise: ["C/C++", "Python", "ROS 2", "Computer vision", "Microcontrollers"],
    coordinator: "To be announced",
    memberCount: 14,
    sortOrder: 1,
  },
  {
    id: "div-mechanical",
    slug: "mechanical",
    name: "Mechanical",
    code: "DIV-02",
    tagline: "Structure, motion, precision.",
    description:
      "The Mechanical division designs and fabricates the bodies of our robots: chassis, mechanisms and the prototypes that prove them.",
    responsibilities: [
      "Mechanical design",
      "Chassis and structural design",
      "Mechanical systems",
      "Fabrication",
      "Prototyping",
    ],
    expertise: ["CAD", "Fabrication", "3D printing", "Mechanisms", "Structural design"],
    coordinator: "To be announced",
    memberCount: 12,
    sortOrder: 2,
  },
  {
    id: "div-electrical",
    slug: "electrical",
    name: "Electrical",
    code: "DIV-03",
    tagline: "Power, signals, sensing.",
    description:
      "The Electrical division designs the circuits, power distribution and sensor systems that connect software intent to physical motion.",
    responsibilities: [
      "Electrical systems",
      "Circuit design",
      "Electronic components",
      "Power distribution",
      "Sensors",
      "Signal systems",
    ],
    expertise: ["PCB design", "Power systems", "Sensors", "Signal conditioning", "Wiring"],
    coordinator: "To be announced",
    memberCount: 11,
    sortOrder: 3,
  },
  {
    id: "div-kominfo",
    slug: "kominfo",
    name: "Kominfo",
    code: "DIV-04",
    tagline: "Records, publication, identity.",
    description:
      "Kominfo runs organizational administration and communication: documentation, publication, design and information management.",
    responsibilities: [
      "Administration",
      "Documentation",
      "Publication",
      "Design",
      "Information management",
      "Organizational administration",
    ],
    expertise: ["Graphic design", "Photography & video", "Content writing", "Administration", "Web publishing"],
    coordinator: "To be announced",
    memberCount: 11,
    sortOrder: 4,
  },
];
