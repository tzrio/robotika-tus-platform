import type { Division } from "@/types";
import type { DivisionFormValues } from "./schemas";

function splitList(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function slugifyDivision(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function createDivisionFromForm(values: DivisionFormValues, sortOrder: number): Division {
  const slug = slugifyDivision(values.name);
  return {
    id: `div-${slug}-${Date.now()}`,
    slug,
    name: values.name.trim(),
    code: values.code.trim().toUpperCase(),
    tagline: values.tagline.trim(),
    description: values.description.trim(),
    coordinator: values.coordinator.trim(),
    responsibilities: splitList(values.responsibilitiesText),
    expertise: splitList(values.expertiseText),
    memberCount: 0,
    sortOrder,
    isActive: true,
  };
}

export function updateDivisionFromForm(existing: Division, values: DivisionFormValues): Division {
  return {
    ...existing,
    name: values.name.trim(),
    code: values.code.trim().toUpperCase(),
    tagline: values.tagline.trim(),
    description: values.description.trim(),
    coordinator: values.coordinator.trim(),
    responsibilities: splitList(values.responsibilitiesText),
    expertise: splitList(values.expertiseText),
  };
}
