import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface FieldProps {
  label: string;
  name: string;
  error?: string;
  hint?: ReactNode;
  className?: string;
  admin?: boolean;
}

function Wrapper({ label, name, error, hint, className, children, required }: FieldProps & { children: ReactNode; required?: boolean }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={name} className="block text-xs font-semibold uppercase tracking-[0.14em] text-ink/80">
        {label} {required && <span className="text-rose-deep" aria-hidden="true">*</span>}
      </label>
      {children}
      {hint && !error && <p id={`${name}-hint`} className="text-xs text-muted">{hint}</p>}
      {error && (
        <p id={`${name}-error`} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({ label, name, error, hint, className, admin, ...props }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Wrapper label={label} name={name} error={error} hint={hint} className={className} required={props.required}>
      <input
        id={name}
        name={name}
        className={admin ? "admin-input" : "field-input"}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : hint ? `${name}-hint` : undefined}
        {...props}
      />
    </Wrapper>
  );
}

export function TextAreaField({ label, name, error, hint, className, admin, ...props }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Wrapper label={label} name={name} error={error} hint={hint} className={className} required={props.required}>
      <textarea id={name} name={name} className={admin ? "admin-input" : "field-input"} aria-invalid={error ? true : undefined} aria-describedby={error ? `${name}-error` : undefined} {...props} />
    </Wrapper>
  );
}

export function SelectField({ label, name, error, hint, className, admin, children, ...props }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Wrapper label={label} name={name} error={error} hint={hint} className={className} required={props.required}>
      <select id={name} name={name} className={admin ? "admin-input" : "field-input"} aria-invalid={error ? true : undefined} aria-describedby={error ? `${name}-error` : undefined} {...props}>
        {children}
      </select>
    </Wrapper>
  );
}

export function FormMessage({ error, success }: { error?: string | null; success?: string | null }) {
  if (!error && !success) return null;
  return (
    <div role={error ? "alert" : "status"} className={cn("border px-4 py-3 text-sm", error ? "border-danger/30 bg-danger/5 text-danger" : "border-success/30 bg-success/5 text-success")}>
      {error || success}
    </div>
  );
}
