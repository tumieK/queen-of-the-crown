"use client";
import { keepValues } from "@/components/ui/keep-values";
import Link from "next/link";
import { useActionState } from "react";
import { loginAction, adminLoginAction, registerAction, forgotPasswordAction, resetPasswordAction, changePasswordAction, type AuthState } from "@/app/auth-actions";
import { TextField, FormMessage } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { PASSWORD_MIN } from "@/lib/validation";

export function LoginForm({ next, admin = false, notice }: { next?: string; admin?: boolean; notice?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(admin ? adminLoginAction : loginAction, {});
  return (
    <form action={action} onSubmit={keepValues(action)} className="space-y-5">
      <FormMessage error={state.error} success={!state.error ? notice : null} />
      {next && <input type="hidden" name="next" value={next} />}
      <TextField label="Email" name="email" type="email" autoComplete="username" required maxLength={254} admin={admin} />
      <TextField label="Password" name="password" type="password" autoComplete="current-password" required maxLength={128} admin={admin} />
      <Button type="submit" className="w-full" size="lg" loading={pending}>Sign in</Button>
      {!admin && (
        <div className="flex justify-between text-sm">
          <Link href="/forgot-password" className="text-muted underline-offset-4 hover:text-ink hover:underline">Forgot password?</Link>
          <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium underline-offset-4 hover:underline">Create account</Link>
        </div>
      )}
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(registerAction, {});
  const f = state.fields ?? {};
  return (
    <form action={action} onSubmit={keepValues(action)} className="space-y-5" noValidate>
      <FormMessage error={state.error} />
      {next && <input type="hidden" name="next" value={next} />}
      <TextField label="Full name" name="name" autoComplete="name" required error={f.name} maxLength={100} />
      <TextField label="Email" name="email" type="email" autoComplete="email" required error={f.email} maxLength={254} />
      <TextField label="Phone (optional)" name="phone" type="tel" autoComplete="tel" error={f.phone} maxLength={20} />
      <TextField label="Password" name="password" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN} maxLength={128} hint={`At least ${PASSWORD_MIN} characters, including letters and a number.`} error={f.password} />
      <TextField label="Confirm password" name="confirmPassword" type="password" autoComplete="new-password" required error={f.confirmPassword} maxLength={128} />
      <Button type="submit" className="w-full" size="lg" loading={pending}>Create account</Button>
      <p className="text-center text-sm text-muted">Already have an account? <Link href="/login" className="font-medium text-ink underline-offset-4 hover:underline">Sign in</Link></p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(forgotPasswordAction, {});
  return (
    <form action={action} onSubmit={keepValues(action)} className="space-y-5">
      <FormMessage error={state.error} success={state.message} />
      <TextField label="Email" name="email" type="email" autoComplete="email" required maxLength={254} />
      <Button type="submit" className="w-full" size="lg" loading={pending}>Send reset link</Button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(resetPasswordAction, {});
  const f = state.fields ?? {};
  return (
    <form action={action} onSubmit={keepValues(action)} className="space-y-5">
      <FormMessage error={state.error} />
      <input type="hidden" name="token" value={token} />
      <TextField label="New password" name="password" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN} maxLength={128} hint={`At least ${PASSWORD_MIN} characters, including letters and a number.`} error={f.password} />
      <TextField label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" required maxLength={128} error={f.confirmPassword} />
      <Button type="submit" className="w-full" size="lg" loading={pending}>Update password</Button>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(changePasswordAction, {});
  const f = state.fields ?? {};
  return (
    <form action={action} onSubmit={keepValues(action)} className="space-y-4">
      <FormMessage error={state.error} success={state.message} />
      <TextField label="Current password" name="currentPassword" type="password" autoComplete="current-password" required error={f.currentPassword} maxLength={128} />
      <TextField label="New password" name="newPassword" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN} error={f.newPassword} maxLength={128} />
      <TextField label="Confirm new password" name="confirmPassword" type="password" autoComplete="new-password" required error={f.confirmPassword} maxLength={128} />
      <Button type="submit" variant="outline" loading={pending}>Change password</Button>
    </form>
  );
}
