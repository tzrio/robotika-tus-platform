"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { contactFormSchema, type ContactFormValues } from "../schemas";

export function ContactForm() {
  const [sent, setSent] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: { fullName: "", email: "", organization: "", topic: "general", message: "" },
  });

  async function onSubmit(values: ContactFormValues) {
    setSent(false);
    setSubmitError(null);
    try {
      const response = await fetch("/api/public/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        const message = data.error ?? "Unable to send message right now.";
        setSubmitError(message);
        toast.error("Submission failed", { description: message });
        return;
      }

      setSent(true);
      toast.success("Message received", {
        description: `Thank you, ${values.fullName}. Your inquiry has been recorded.`,
      });
      reset();
    } catch {
      const message = "Network error while sending message.";
      setSubmitError(message);
      toast.error("Submission failed", { description: message });
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 rounded-lg border border-line bg-surface p-6">
      <h2 className="font-display text-lg font-extrabold">Send a message</h2>
      {sent && (
        <Alert tone="ok" title="Message received">
          Your inquiry has been submitted to Robotika TUS.
        </Alert>
      )}
      {submitError && (
        <Alert tone="error" title="Submission failed">
          {submitError}
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="c-name" required error={errors.fullName?.message}>
          <Input id="c-name" invalid={!!errors.fullName} {...register("fullName")} />
        </Field>
        <Field label="Email" htmlFor="c-email" required error={errors.email?.message}>
          <Input id="c-email" type="email" invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Organization / Institution (optional)" htmlFor="c-org">
          <Input id="c-org" {...register("organization")} />
        </Field>
        <Field label="Topic" htmlFor="c-topic" required>
          <Select id="c-topic" {...register("topic")}>
            <option value="general">General inquiry</option>
            <option value="collaboration">Collaboration / Partnership</option>
            <option value="sponsorship">Sponsorship</option>
            <option value="recruitment">Recruitment question</option>
            <option value="other">Other</option>
          </Select>
        </Field>
      </div>
      <Field label="Message" htmlFor="c-msg" required error={errors.message?.message}>
        <Textarea id="c-msg" className="min-h-32" invalid={!!errors.message} {...register("message")} />
      </Field>
      <Button type="submit" loading={isSubmitting}>
        <Send /> Send message
      </Button>
    </form>
  );
}
