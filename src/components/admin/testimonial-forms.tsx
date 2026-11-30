"use client";
import { keepValues } from "@/components/ui/keep-values";
import { useActionState } from "react";
import { testimonialAction, type AdminState } from "@/app/admin/(panel)/actions";
import { AdminButton, Notice } from "./ui";

export function NewTestimonialForm() {
  const [state, action, pending] = useActionState<AdminState, FormData>(testimonialAction, {});
  return (
    <form action={action} onSubmit={keepValues(action)} className="grid gap-2 sm:grid-cols-[1fr_1fr_6rem]">
      <input type="hidden" name="cmd" value="create" />
      <label className="text-xs">Customer name *<input name="author" required maxLength={80} className="admin-input mt-1" /></label>
      <label className="text-xs">Location<input name="location" maxLength={80} className="admin-input mt-1" /></label>
      <label className="text-xs">Rating<select name="rating" defaultValue="5" className="admin-input mt-1">{[5, 4, 3, 2, 1].map((r) => <option key={r}>{r}</option>)}</select></label>
      <label className="text-xs sm:col-span-3">Quote *<textarea name="quote" required maxLength={600} rows={2} className="admin-input mt-1" /></label>
      <div className="sm:col-span-3"><AdminButton disabled={pending}>Add testimonial</AdminButton></div>
      {state.error && <div className="sm:col-span-3"><Notice kind="error">{state.error}</Notice></div>}
    </form>
  );
}

export function TestimonialRowActions({ id, active }: { id: string; active: boolean }) {
  const [, action] = useActionState<AdminState, FormData>(testimonialAction, {});
  return (
    <div className="flex gap-2 text-xs">
      <form action={action}><input type="hidden" name="cmd" value="toggle" /><input type="hidden" name="id" value={id} /><button className="rounded border border-sand px-2 py-1">{active ? "Hide" : "Show"}</button></form>
      <form action={action} onSubmit={(e) => { if (!confirm("Delete testimonial?")) e.preventDefault(); }}><input type="hidden" name="cmd" value="delete" /><input type="hidden" name="id" value={id} /><button className="rounded border border-red-200 px-2 py-1 text-danger">Delete</button></form>
    </div>
  );
}
