"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { newEventSchema, type NewEventValues } from "@/features/events/schemas";
import { createEventFromForm, localInputToIso } from "@/features/events/service";
import type { EventStatus, OrgEvent } from "@/types";

function isoToLocalInput(iso?: string): string {
  if (!iso) return "";
  return iso.slice(0, 16);
}

interface EventFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  divisions: string[];
  periodId: string;
  initial?: OrgEvent | null;
  onSave: (event: OrgEvent, isEdit: boolean) => void;
}

export function EventFormDialog({
  open,
  onOpenChange,
  divisions,
  periodId,
  initial,
  onSave,
}: EventFormDialogProps) {
  const isEdit = Boolean(initial);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<NewEventValues>({
    resolver: zodResolver(newEventSchema),
    defaultValues: {
      title: "",
      description: "",
      startsAt: "",
      endsAt: "",
      location: "",
      division: "",
      pic: "",
      status: "draft",
    },
  });

  React.useEffect(() => {
    if (open) {
      reset(
        initial
          ? {
              title: initial.title,
              description: initial.description,
              startsAt: isoToLocalInput(initial.startsAt),
              endsAt: isoToLocalInput(initial.endsAt),
              location: initial.location,
              division: initial.division ?? "",
              pic: initial.pic,
              status: initial.status,
            }
          : {
              title: "",
              description: "",
              startsAt: "",
              endsAt: "",
              location: "",
              division: "",
              pic: "",
              status: "draft",
            },
      );
    }
  }, [open, initial, reset]);

  async function onSubmit(values: NewEventValues) {
    const saved: OrgEvent = initial
      ? {
          ...initial,
          title: values.title.trim(),
          description: values.description?.trim() ?? "",
          startsAt: localInputToIso(values.startsAt),
          endsAt: values.endsAt ? localInputToIso(values.endsAt) : undefined,
          location: values.location.trim(),
          division: values.division || null,
          pic: values.pic.trim(),
          status: (values.status as EventStatus) ?? initial.status,
        }
      : createEventFromForm(values, periodId);

    onSave(saved, isEdit);
    toast.success(isEdit ? "Event updated" : "Event created", { description: saved.title });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={isEdit ? "Edit event" : "Create event"}
        description="Changes are saved to the local mock store."
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <DialogBody className="space-y-4">
            <Field label="Title" htmlFor="ef-title" required error={errors.title?.message}>
              <Input id="ef-title" invalid={!!errors.title} placeholder="e.g. Workshop: PCB design basics" {...register("title")} />
            </Field>
            <Field label="Description" htmlFor="ef-desc" error={errors.description?.message}>
              <Textarea id="ef-desc" invalid={!!errors.description} placeholder="Objectives, agenda and notes…" {...register("description")} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Starts at (WIB)" htmlFor="ef-start" required error={errors.startsAt?.message}>
                <Input id="ef-start" type="datetime-local" invalid={!!errors.startsAt} {...register("startsAt")} />
              </Field>
              <Field label="Ends at (WIB)" htmlFor="ef-end" error={errors.endsAt?.message}>
                <Input id="ef-end" type="datetime-local" invalid={!!errors.endsAt} {...register("endsAt")} />
              </Field>
              <Field label="Location" htmlFor="ef-loc" required error={errors.location?.message}>
                <Input id="ef-loc" invalid={!!errors.location} placeholder="e.g. Lab Robotika" {...register("location")} />
              </Field>
              <Field label="Person in charge (PIC)" htmlFor="ef-pic" required error={errors.pic?.message}>
                <Input id="ef-pic" invalid={!!errors.pic} placeholder="Member name" {...register("pic")} />
              </Field>
              <Field label="Division" htmlFor="ef-div">
                <Select id="ef-div" {...register("division")}>
                  <option value="">Organization-wide</option>
                  {divisions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Status" htmlFor="ef-status">
                <Select id="ef-status" {...register("status")}>
                  <option value="draft">Draft</option>
                  <option value="planned">Planned</option>
                  <option value="ongoing">Ongoing</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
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
              {isEdit ? "Save changes" : "Create event"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
