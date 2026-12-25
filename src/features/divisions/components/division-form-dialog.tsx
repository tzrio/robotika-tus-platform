"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import type { Division } from "@/types";
import { divisionSchema, type DivisionFormValues } from "../schemas";
import { createDivisionFromForm, updateDivisionFromForm } from "../service";

interface DivisionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: Division | null;
  nextSortOrder: number;
  onSave: (division: Division, isEdit: boolean) => void;
}

export function DivisionFormDialog({
  open,
  onOpenChange,
  initial,
  nextSortOrder,
  onSave,
}: DivisionFormDialogProps) {
  const isEdit = Boolean(initial);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DivisionFormValues>({
    resolver: zodResolver(divisionSchema),
    defaultValues: {
      name: "",
      code: "",
      tagline: "",
      description: "",
      coordinator: "",
      responsibilitiesText: "",
      expertiseText: "",
    },
  });

  React.useEffect(() => {
    if (open) {
      reset(
        initial
          ? {
              name: initial.name,
              code: initial.code,
              tagline: initial.tagline,
              description: initial.description,
              coordinator: initial.coordinator,
              responsibilitiesText: initial.responsibilities.join("\n"),
              expertiseText: initial.expertise.join(", "),
            }
          : {
              name: "",
              code: `DIV-0${nextSortOrder}`,
              tagline: "",
              description: "",
              coordinator: "",
              responsibilitiesText: "",
              expertiseText: "",
            },
      );
    }
  }, [open, initial, nextSortOrder, reset]);

  async function onSubmit(values: DivisionFormValues) {
    const saved = initial
      ? updateDivisionFromForm(initial, values)
      : createDivisionFromForm(values, nextSortOrder);
    onSave(saved, isEdit);
    toast.success(isEdit ? "Division updated" : "Division created", { description: saved.name });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={isEdit ? `Edit ${initial?.name}` : "Create division"}
        description="Divisions are configurable and not hardcoded into the platform."
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <DialogBody className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Division name" htmlFor="d-name" required error={errors.name?.message}>
                <Input id="d-name" invalid={!!errors.name} placeholder="e.g. Research & AI" {...register("name")} />
              </Field>
              <Field label="Code" htmlFor="d-code" required error={errors.code?.message}>
                <Input id="d-code" invalid={!!errors.code} placeholder="e.g. DIV-05" {...register("code")} />
              </Field>
              <Field label="Tagline" htmlFor="d-tag" required error={errors.tagline?.message}>
                <Input id="d-tag" invalid={!!errors.tagline} placeholder="Short division motto" {...register("tagline")} />
              </Field>
              <Field label="Coordinator" htmlFor="d-coord" required error={errors.coordinator?.message}>
                <Input id="d-coord" invalid={!!errors.coordinator} placeholder="Coordinator name" {...register("coordinator")} />
              </Field>
            </div>
            <Field label="Description" htmlFor="d-desc" required error={errors.description?.message}>
              <Textarea id="d-desc" invalid={!!errors.description} {...register("description")} />
            </Field>
            <Field
              label="Responsibilities"
              htmlFor="d-resp"
              required
              hint="One per line or comma-separated"
              error={errors.responsibilitiesText?.message}
            >
              <Textarea id="d-resp" invalid={!!errors.responsibilitiesText} {...register("responsibilitiesText")} />
            </Field>
            <Field
              label="Areas of expertise"
              htmlFor="d-exp"
              required
              hint="Comma-separated (e.g. ROS 2, PCB design, CAD)"
              error={errors.expertiseText?.message}
            >
              <Input id="d-exp" invalid={!!errors.expertiseText} {...register("expertiseText")} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" loading={isSubmitting}>
              {isEdit ? "Save changes" : "Create division"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
