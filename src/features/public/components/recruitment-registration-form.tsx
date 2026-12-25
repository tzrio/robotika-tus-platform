"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form-controls";
import { applicantsStore } from "@/data/mock/admin-stores";
import { makeId } from "@/lib/utils";
import type { Division, RecruitmentApplicant } from "@/types";
import { publicRegistrationSchema, type PublicRegistrationValues } from "../schemas";

/**
 * Public recruitment registration form connected directly to the RMS `applicantsStore`.
 * Registers applicants in `stage: "registered"` — never as active members.
 */
export function RecruitmentRegistrationForm({
  divisions,
  batchName,
}: {
  divisions: Division[];
  batchName: string;
}) {
  const [, setApplicants] = applicantsStore.useStore();
  const [submittedName, setSubmittedName] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PublicRegistrationValues>({
    resolver: zodResolver(publicRegistrationSchema) as never,
    defaultValues: {
      fullName: "",
      nim: "",
      email: "",
      phone: "",
      studyProgram: "",
      intakeYear: 2026,
      preferredDivisionId: divisions[0]?.id ?? "",
      secondChoiceDivisionName: "",
    },
  });

  async function onSubmit(values: PublicRegistrationValues) {
    setSubmitError(null);
    const div = divisions.find((d) => d.id === values.preferredDivisionId);
    const secondDiv = divisions.find((d) => d.name === values.secondChoiceDivisionName);

    try {
      const response = await fetch("/api/public/recruitment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: values.fullName.trim(),
          nim: values.nim.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
          studyProgram: values.studyProgram.trim(),
          intakeYear: Number(values.intakeYear),
          preferredDivisionId: values.preferredDivisionId,
          secondChoiceDivisionId: secondDiv?.id ?? null,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        const message = data.error ?? "Unable to submit registration right now.";
        setSubmitError(message);
        toast.error("Registration failed", { description: message });
        return;
      }

      const applicant: RecruitmentApplicant = {
        id: makeId("app"),
        batchName,
        fullName: values.fullName.trim(),
        nim: values.nim.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        studyProgram: values.studyProgram.trim(),
        intakeYear: values.intakeYear,
        preferredDivisionId: values.preferredDivisionId,
        preferredDivisionName: div?.name ?? "Software",
        secondChoiceDivisionName: values.secondChoiceDivisionName || undefined,
        stage: "registered",
        registeredAt: new Date().toISOString(),
        interviewScores: [null, null, null, null],
        trialAttendanceScore: null,
        trialAbsenceCount: 0,
        trialOnlineExceptionCount: 0,
        trialAssignmentScore: null,
        trialActivenessScore: null,
        examScore: null,
        bonusPoints: [],
      };
      setApplicants((prev) => [applicant, ...prev]);
      setSubmittedName(applicant.fullName);
      toast.success("Registration received", {
        description: `${applicant.fullName} registered in the Recruitment pipeline.`,
      });
      reset();
    } catch {
      const message = "Network error while submitting registration.";
      setSubmitError(message);
      toast.error("Registration failed", { description: message });
    }
  }

  if (submittedName) {
    return (
      <Alert tone="ok" title="Registration received (mock pipeline)">
        <p>
          Thank you, <strong>{submittedName}</strong>. Your application is now in the <strong>Registered</strong> stage in the RMS Recruitment module.
          Applicants are not active members until the official acceptance decision.
        </p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => setSubmittedName(null)}>
          Submit another registration
        </Button>
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 rounded-lg border border-line bg-surface p-6">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="size-4 text-signal-600" />
        <h3 className="font-display text-base font-extrabold">Applicant Registration Form ({batchName})</h3>
      </div>
      {submitError && (
        <Alert tone="error" title="Registration failed">
          {submitError}
        </Alert>
      )}
      <p className="text-xs text-muted">
        Submissions are stored in the local mock Recruitment store so they can be reviewed in <code>/portal/recruitment</code>.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="reg-name" required error={errors.fullName?.message}>
          <Input id="reg-name" invalid={!!errors.fullName} {...register("fullName")} />
        </Field>
        <Field label="NIM" htmlFor="reg-nim" required error={errors.nim?.message}>
          <Input id="reg-nim" invalid={!!errors.nim} {...register("nim")} />
        </Field>
        <Field label="Email" htmlFor="reg-email" required error={errors.email?.message}>
          <Input id="reg-email" type="email" invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Phone" htmlFor="reg-phone" required error={errors.phone?.message}>
          <Input id="reg-phone" invalid={!!errors.phone} {...register("phone")} />
        </Field>
        <Field label="Study program" htmlFor="reg-prog" required error={errors.studyProgram?.message}>
          <Input id="reg-prog" invalid={!!errors.studyProgram} {...register("studyProgram")} />
        </Field>
        <Field label="Intake year" htmlFor="reg-year" required error={errors.intakeYear?.message}>
          <Input id="reg-year" type="number" invalid={!!errors.intakeYear} {...register("intakeYear")} />
        </Field>
        <Field label="Preferred division" htmlFor="reg-div1" required error={errors.preferredDivisionId?.message}>
          <Select id="reg-div1" {...register("preferredDivisionId")}>
            {divisions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.code})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Second choice (optional)" htmlFor="reg-div2">
          <Select id="reg-div2" {...register("secondChoiceDivisionName")}>
            <option value="">None</option>
            {divisions.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Button type="submit" loading={isSubmitting}>
        <UserPlus /> Submit registration
      </Button>
    </form>
  );
}
