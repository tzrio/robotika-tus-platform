import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { allPortalItems, findNavItem } from "@/components/navigation/portal-nav";
import { ModulePlaceholder } from "@/features/dashboard/components/module-placeholder";

const modules = allPortalItems.filter((i) => i.href !== "/portal" && !i.implemented);

export function generateStaticParams() {
  return modules.map((m) => ({ module: m.href.replace("/portal/", "") }));
}

export async function generateMetadata({ params }: PageProps<"/portal/[module]">): Promise<Metadata> {
  const { module } = await params;
  const item = findNavItem(`/portal/${module}`);
  return { title: item?.label ?? "Not found" };
}

export default async function PortalModulePage({ params }: PageProps<"/portal/[module]">) {
  const { module } = await params;
  const item = modules.find((m) => m.href === `/portal/${module}`);
  if (!item) notFound();
  // Only plain data crosses the server/client boundary (icons are functions).
  const { label, summary, planned, permission } = item;
  return <ModulePlaceholder item={{ label, summary, planned, permission }} />;
}
