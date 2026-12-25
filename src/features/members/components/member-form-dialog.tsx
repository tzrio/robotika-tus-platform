"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogClose, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { memberSchema, type MemberFormValues } from "../schemas";
import { createMemberFromForm, updateMemberFromForm } from "../service";
import { roleLabels, roleOrder } from "@/lib/rbac/permissions";
import type { Division, Member } from "@/types";

interface MemberFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  divisions: Division[];
  periodId: string;
  periodName: string;
  initial?: Member | null;
  onSave: (member: Member, isEdit: boolean) => void;
}

export function MemberFormDialog({
  open,
  onOpenChange,
  divisions,
  periodId,
  periodName,
  initial,
  onSave,
}: MemberFormDialogProps) {
  const isEdit = Boolean(initial);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MemberFormValues>({
    resolver: zodResolver(memberSchema) as never,
    defaultValues: initial
      ? {
          fullName: initial.fullName,
          nim: initial.nim,
          email: initial.email,
          phone: initial.phone,
          studyProgram: initial.studyProgram,
          intakeYear: initial.intakeYear,
          divisionId: initial.divisionId,
          position: initial.position,
          accountRole: initial.accountRole,
          status: initial.status,
        }
      : {
          fullName: "",
          nim: "",
          email: "",
          phone: "",
          studyProgram: "",
          intakeYear: 2025,
          divisionId: divisions[0]?.id ?? "",
          position: "Anggota",
          accountRole: "anggota",
          status: "active",
        },
  });

  React.useEffect(() => {
    if (open) {
      reset(
        initial
          ? {
              fullName: initial.fullName,
              nim: initial.nim,
              email: initial.email,
              phone: initial.phone,
              studyProgram: initial.studyProgram,
              intakeYear: initial.intakeYear,
              divisionId: initial.divisionId,
              position: initial.position,
              accountRole: initial.accountRole,
              status: initial.status,
            }
          : {
              fullName: "",
              nim: "",
              email: "",
              phone: "",
              studyProgram: "",
              intakeYear: 2025,
              divisionId: divisions[0]?.id ?? "",
              position: "Anggota",
              accountRole: "anggota",
              status: "active",
            },
      );
    }
  }, [open, initial, divisions, reset]);

  async function onSubmit(values: MemberFormValues) {
    const saved = initial
      ? updateMemberFromForm(initial, values, divisions, periodId, periodName)
      : createMemberFromForm(values, divisions, periodId, periodName);
    onSave(saved, isEdit);
    toast.success(isEdit ? "Member updated" : "Member added", { description: saved.fullName });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={isEdit ? "Edit member" : "Add member"}
        description="Organizational position is period-scoped and separate from the system account role."
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <DialogBody className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="m-name" required error={errors.fullName?.message}>
                <Input id="m-name" invalid={!!errors.fullName} placeholder="e.g. Raka Pratama" {...register("fullName")} />
              </Field>
              <Field label="NIM" htmlFor="m-nim" required error={errors.nim?.message}>
                <Input id="m-nim" invalid={!!errors.nim} placeholder="e.g. 1203240011" {...register("nim")} />
              </Field>
              <Field label="Email" htmlFor="m-email" required error={errors.email?.message}>
                <Input id="m-email" type="email" invalid={!!errors.email} {...register("email")} />
              </Field>
              <Field label="Phone" htmlFor="m-phone" required error={errors.phone?.message}>
                <Input id="m-phone" invalid={!!errors.phone} placeholder="08xx-xxxx-xxxx" {...register("phone")} />
              </Field>
              <Field label="Study program" htmlFor="m-prog" required error={errors.studyProgram?.message}>
                <Input id="m-prog" invalid={!!errors.studyProgram} placeholder="e.g. Teknik Elektro" {...register("studyProgram")} />
              </Field>
              <Field label="Intake year" htmlFor="m-year" required error={errors.intakeYear?.message}>
                <Input id="m-year" type="number" invalid={!!errors.intakeYear} {...register("intakeYear")} />
              </Field>
              <Field label="Division" htmlFor="m-div" required error={errors.divisionId?.message}>
                <Select id="m-div" invalid={!!errors.divisionId} {...register("divisionId")}>
                  {divisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Organizational position"
                htmlFor="m-pos"
                required
                hint={`Position held during period ${periodName}`}
                error={errors.position?.message}
              >
                <Input id="m-pos" invalid={!!errors.position} placeholder="e.g. Koordinator Software, Anggota" {...register("position")} />
              </Field>
              <Field
                label="System account role"
                htmlFor="m-role"
                required
                hint="Controls system access (simulated in mock mode)"
                error={errors.accountRole?.message}
              >
                <Select id="m-role" invalid={!!errors.accountRole} {...register("accountRole")}>
                  {roleOrder
                    .filter((r) => r !== "applicant")
                    .map((r) => (
                      <option key={r} value={r}>
                        {roleLabels[r]}
                      </option>
                    ))}
                </Select>
              </Field>
              <Field label="Membership status" htmlFor="m-status" required error={errors.status?.message}>
                <Select id="m-status" invalid={!!errors.status} {...register("status")}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="alumni">Alumni</option>
                  <option value="resigned">Resigned</option>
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
              {isEdit ? "Save changes" : "Add member"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
