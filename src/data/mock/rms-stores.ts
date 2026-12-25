"use client";

import { createMockStore } from "./store";
import { seedAttendance, seedDivisions, seedEvents, seedMembers, seedPrograms, seedTasks } from "./rms-seed";

export const membersStore = createMockStore("rms.members.v1", seedMembers);
export const divisionsStore = createMockStore("rms.divisions.v1", seedDivisions);
export const eventsStore = createMockStore("rms.events.v1", seedEvents);
export const attendanceStore = createMockStore("rms.attendance.v1", seedAttendance);
export const programsStore = createMockStore("rms.programs.v1", seedPrograms);
export const tasksStore = createMockStore("rms.tasks.v1", seedTasks);
