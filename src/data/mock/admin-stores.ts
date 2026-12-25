"use client";

import { createMockStore } from "./store";
import {
  seedApplicants,
  seedBudgets,
  seedDocuments,
  seedInventoryItems,
  seedInventoryLoans,
  seedLetterSequences,
  seedLetters,
  seedRecruitmentConfig,
  seedTransactions,
} from "./admin-seed";

export const documentsStore = createMockStore("rms.documents.v1", seedDocuments);
export const lettersStore = createMockStore("rms.letters.v1", seedLetters);
export const letterSequencesStore = createMockStore("rms.letter-sequences.v1", seedLetterSequences);
export const transactionsStore = createMockStore("rms.transactions.v1", seedTransactions);
export const budgetsStore = createMockStore("rms.budgets.v1", seedBudgets);
export const inventoryItemsStore = createMockStore("rms.inventory-items.v1", seedInventoryItems);
export const inventoryLoansStore = createMockStore("rms.inventory-loans.v1", seedInventoryLoans);
export const applicantsStore = createMockStore("rms.applicants.v1", seedApplicants);
export const recruitmentConfigStore = createMockStore("rms.recruitment-config.v1", seedRecruitmentConfig);
