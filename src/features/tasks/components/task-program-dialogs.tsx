"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import type { Program, TaskItem } from "@/types";
import { programSchema, taskSchema, type ProgramFormValues, type TaskFormValues } from "../schemas";
import { createProgramFromForm, createTaskFromForm } from "../service";

export function ProgramFormDialog({
  open,
  onOpenChange,
  divisions,
  periodId,
  initial,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  divisions: string[];
  periodId: string;
  initial?: Program | null;
  onSave: (program: Program, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(initial);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProgramFormValues>({
    resolver: zodResolver(programSchema),
    defaultValues: { name: "", description: "", division: "", pic: "", status: "planned", startsOn: "2027-01-01", endsOn: "2027-06-30" },
  });

  React.useEffect(() => {
    if (open) {
      reset(
        initial
          ? {
              name: initial.name,
              description: initial.description,
              division: initial.division ?? "",
              pic: initial.pic,
              status: initial.status,
              startsOn: initial.startsOn,
              endsOn: initial.endsOn,
            }
          : { name: "", description: "", division: "", pic: "", status: "planned", startsOn: "2027-01-01", endsOn: "2027-06-30" },
      );
    }
  }, [open, initial, reset]);

  async function onSubmit(values: ProgramFormValues) {
    const saved = initial
      ? { ...initial, ...values, division: values.division || null }
      : createProgramFromForm(values, periodId);
    onSave(saved, isEdit);
    toast.success(isEdit ? "Program updated" : "Program created", { description: saved.name });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={isEdit ? "Edit program" : "Create program"} size="lg">
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <DialogBody className="space-y-4">
            <Field label="Program name" htmlFor="p-name" required error={errors.name?.message}>
              <Input id="p-name" invalid={!!errors.name} {...register("name")} />
            </Field>
            <Field label="Description" htmlFor="p-desc" required error={errors.description?.message}>
              <Textarea id="p-desc" invalid={!!errors.description} {...register("description")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="PIC" htmlFor="p-pic" required error={errors.pic?.message}>
                <Input id="p-pic" invalid={!!errors.pic} {...register("pic")} />
              </Field>
              <Field label="Division" htmlFor="p-div">
                <Select id="p-div" {...register("division")}>
                  <option value="">Organization-wide</option>
                  {divisions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Starts on" htmlFor="p-start" required error={errors.startsOn?.message}>
                <Input id="p-start" type="date" invalid={!!errors.startsOn} {...register("startsOn")} />
              </Field>
              <Field label="Ends on" htmlFor="p-end" required error={errors.endsOn?.message}>
                <Input id="p-end" type="date" invalid={!!errors.endsOn} {...register("endsOn")} />
              </Field>
              <Field label="Status" htmlFor="p-status">
                <Select id="p-status" {...register("status")}>
                  <option value="planned">Planned</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="archived">Archived</option>
                </Select>
              </Field>
            </div>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" loading={isSubmitting}>
              {isEdit ? "Save changes" : "Create program"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TaskFormDialog({
  open,
  onOpenChange,
  programs,
  divisions,
  initial,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  programs: Program[];
  divisions: string[];
  initial?: TaskItem | null;
  onSave: (task: TaskItem, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(initial);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: "",
      description: "",
      programId: programs[0]?.id ?? "",
      assignee: "",
      division: "",
      dueAt: "2027-01-25",
      priority: "medium",
      status: "not_started",
    },
  });

  React.useEffect(() => {
    if (open) {
      reset(
        initial
          ? {
              title: initial.title,
              description: initial.description ?? "",
              programId: initial.programId,
              assignee: initial.assignee ?? "",
              division: initial.division ?? "",
              dueAt: initial.dueAt.slice(0, 10),
              priority: initial.priority ?? "medium",
              status: initial.status,
            }
          : {
              title: "",
              description: "",
              programId: programs[0]?.id ?? "",
              assignee: "",
              division: "",
              dueAt: "2027-01-25",
              priority: "medium",
              status: "not_started",
            },
      );
    }
  }, [open, initial, programs, reset]);

  async function onSubmit(values: TaskFormValues) {
    const prog = programs.find((p) => p.id === values.programId);
    const saved: TaskItem = initial
      ? {
          ...initial,
          title: values.title.trim(),
          description: values.description?.trim() ?? "",
          programId: values.programId,
          program: prog?.name ?? initial.program,
          assignee: values.assignee.trim(),
          division: values.division || prog?.division || undefined,
          dueAt: values.dueAt.length === 10 ? `${values.dueAt}T23:59:00+07:00` : values.dueAt,
          priority: values.priority,
          status: values.status,
        }
      : createTaskFromForm(values, programs);

    onSave(saved, isEdit);
    toast.success(isEdit ? "Task updated" : "Task created", { description: saved.title });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={isEdit ? "Edit task" : "Assign task"} size="lg">
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <DialogBody className="space-y-4">
            <Field label="Task title" htmlFor="t-title" required error={errors.title?.message}>
              <Input id="t-title" invalid={!!errors.title} {...register("title")} />
            </Field>
            <Field label="Description" htmlFor="t-desc" error={errors.description?.message}>
              <Textarea id="t-desc" invalid={!!errors.description} {...register("description")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Program" htmlFor="t-prog" required error={errors.programId?.message}>
                <Select id="t-prog" invalid={!!errors.programId} {...register("programId")}>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Assignee" htmlFor="t-assignee" required error={errors.assignee?.message}>
                <Input id="t-assignee" invalid={!!errors.assignee} placeholder="Member name" {...register("assignee")} />
              </Field>
              <Field label="Division" htmlFor="t-div">
                <Select id="t-div" {...register("division")}>
                  <option value="">Same as program</option>
                  {divisions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Deadline" htmlFor="t-due" required error={errors.dueAt?.message}>
                <Input id="t-due" type="date" invalid={!!errors.dueAt} {...register("dueAt")} />
              </Field>
              <Field label="Priority" htmlFor="t-prio">
                <Select id="t-prio" {...register("priority")}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </Select>
              </Field>
              <Field label="Status" htmlFor="t-status">
                <Select id="t-status" {...register("status")}>
                  <option value="not_started">Not Started</option>
                  <option value="in_progress">In Progress</option>
                  <option value="submitted">Submitted</option>
                  <option value="under_review">Under Review</option>
                  <option value="revision_required">Revision Required</option>
                  <option value="completed">Completed</option>
                </Select>
              </Field>
            </div>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" loading={isSubmitting}>
              {isEdit ? "Save changes" : "Assign task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
