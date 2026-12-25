import { mockDivisions } from "@/data/mock/divisions";
import {
  mockAboutProfile,
  mockAchievements,
  mockActivities,
  mockNews,
  mockPublicRecruitment,
} from "@/data/mock/public";
import type {
  AboutProfileData,
  Division,
  PublicAchievement,
  PublicActivity,
  PublicNewsItem,
  PublicRecruitmentConfig,
} from "@/types";

/** Public-site data access (published content only). Mock-backed until Phase 4. */
export async function getDivisions(): Promise<Division[]> {
  return [...mockDivisions].sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function getAboutProfile(): Promise<AboutProfileData> {
  return mockAboutProfile;
}

export async function getPublicRecruitmentConfig(): Promise<PublicRecruitmentConfig> {
  return mockPublicRecruitment;
}

export async function getNews(): Promise<PublicNewsItem[]> {
  return [...mockNews].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export async function getLatestNews(limit = 3): Promise<PublicNewsItem[]> {
  return (await getNews()).slice(0, limit);
}

export async function getNewsBySlug(slug: string): Promise<PublicNewsItem | undefined> {
  return mockNews.find((n) => n.slug === slug);
}

export async function getActivities(): Promise<PublicActivity[]> {
  return mockActivities;
}

export async function getActivityBySlug(slug: string): Promise<PublicActivity | undefined> {
  return mockActivities.find((a) => a.slug === slug);
}

export async function getAchievements(): Promise<PublicAchievement[]> {
  return mockAchievements;
}

export async function getAchievementBySlug(slug: string): Promise<PublicAchievement | undefined> {
  return mockAchievements.find((a) => a.slug === slug);
}
