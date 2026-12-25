"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { newEventSchema, type NewEventValues } from "@/features/events/schemas";
import { createEventFromForm } from "@/features/events/service";
import type { OrgEvent } from "@/types";

export function NewEventDialog({ divisions, onCreate }: { divisions: string[]; onCreate: (event: OrgEvent) => void }) {
  const [open, setOpen] = React.useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<NewEventValues>({
    resolver: zodResolver(newEventSchema),
    defaultValues: { title: "", startsAt: "", location: "", division: "", pic: "" },
  });

  async function onSubmit(values: NewEventValues) {
    // Mock repository: no network. Phase 4 replaces this with a server action.
    const event = createEventFromForm(values);
    onCreate(event);
    toast.success("Event created as draft", { description: event.title });
    reset();
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus /> New event
        </Button>
      </DialogTrigger>
      <DialogContent title="Create event" description="New events are saved as drafts until planned." size="md">
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <DialogBody className="space-y-4">
            <Field label="Title" htmlFor="ev-title" required error={errors.title?.message}>
              <Input
                id="ev-title"
                invalid={!!errors.title}
                placeholder="e.g. Workshop: PCB design basics"
                {...register("title")}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date & time (WIB)" htmlFor="ev-start" required error={errors.startsAt?.message}>
                <Input id="ev-start" type="datetime-local" invalid={!!errors.startsAt} {...register("startsAt")} />
              </Field>
              <Field label="Location" htmlFor="ev-location" required error={errors.location?.message}>
                <Input
                  id="ev-location"
                  invalid={!!errors.location}
                  placeholder="e.g. Lab Robotika"
                  {...register("location")}
                />
              </Field>
              <Field label="Division" htmlFor="ev-division" hint="Leave as organization-wide for general events.">
                <Select id="ev-division" {...register("division")}>
                  <option value="">Organization-wide</option>
                  {divisions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Person in charge" htmlFor="ev-pic" required error={errors.pic?.message}>
                <Input id="ev-pic" invalid={!!errors.pic} placeholder="Name or position" {...register("pic")} />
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
              Create event
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
