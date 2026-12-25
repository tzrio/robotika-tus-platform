"use client";

import { createMockStore } from "./store";
import {
  seedConfigHistory,
  seedKnowledgeArticles,
  seedOrgSettings,
  seedPeriods,
  seedPositions,
  seedProjects,
} from "./phase3-seed";

export const periodsStore = createMockStore("rms.periods.v1", seedPeriods);
export const structureStore = createMockStore("rms.structure.v1", seedPositions);
export const projectsStore = createMockStore("rms.projects.v1", seedProjects);
export const knowledgeStore = createMockStore("rms.knowledge.v1", seedKnowledgeArticles);
export const orgSettingsStore = createMockStore("rms.org-settings.v1", seedOrgSettings);
export const configHistoryStore = createMockStore("rms.config-history.v1", seedConfigHistory);
