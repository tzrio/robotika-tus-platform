"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { LogIn } from "lucide-react";
import { Wordmark } from "@/components/shared/logo";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const loginSchema = z.object({
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});
type LoginValues = z.infer<typeof loginSchema>;

const emptySubscribe = () => () => {};

export default function LoginPage() {
  const router = useRouter();
  const hydrated = React.useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [authError, setAuthError] = React.useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  async function onSubmit(values: LoginValues) {
    setAuthError(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });

      if (error) {
        setAuthError("Invalid email or password, or account is not active.");
        return;
      }

      toast.success("Signed in", { description: "Verifying your RMS access..." });
      router.push("/portal");
      router.refresh();
    } catch {
      setAuthError("Authentication service is unavailable. Check environment configuration.");
    }
  }

  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-graphite-950 px-4 py-10">
      <div aria-hidden className="bg-schematic absolute inset-0" />
      <div className="crosshair relative w-full max-w-sm rounded-lg border border-white/15 bg-surface shadow-pop">
        <div className="border-b border-line p-5">
          <Link href="/" aria-label="Back to the public website">
            <Wordmark />
          </Link>
          <h1 className="mt-5 font-display text-xl font-extrabold">Sign in to RMS</h1>
          <p className="mt-1 text-[13px] text-muted">
            Robotika Management System for management, members and applicants.
          </p>
        </div>
        <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4 p-5">
          {authError && (
            <Alert tone="error" title="Sign-in failed">
              {authError}
            </Alert>
          )}
          <Field label="Email" htmlFor="email" required error={errors.email?.message}>
            <Input id="email" type="email" autoComplete="username" invalid={!!errors.email} {...register("email")} />
          </Field>
          <Field label="Password" htmlFor="password" required error={errors.password?.message}>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              invalid={!!errors.password}
              {...register("password")}
            />
          </Field>
          <Button type="submit" className="w-full" loading={isSubmitting} disabled={!hydrated || isSubmitting}>
            <LogIn /> Sign in
          </Button>
          <p className="text-center text-xs text-muted">
            Not a member yet?{" "}
            <Link href="/recruitment" className="font-bold text-ink underline underline-offset-2">
              See recruitment
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
