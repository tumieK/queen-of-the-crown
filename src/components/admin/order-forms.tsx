"use client";
import { keepValues } from "@/components/ui/keep-values";
import { useActionState, useRef, useEffect } from "react";
import { updateOrderStatusAction, addOrderNoteAction, type AdminState } from "@/app/admin/(panel)/actions";
import { AdminButton, Notice } from "./ui";

export function OrderStatusForm({ orderId, options, courier, trackingNumber }: { orderId: string; options: { value: string; label: string }[]; courier: string | null; trackingNumber: string | null }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(updateOrderStatusAction, {});
  return (
    <form action={action} onSubmit={keepValues(action)} className="space-y-3">
      {state.error && <Notice kind="error">{state.error}</Notice>}
      {state.message && <Notice kind="success">{state.message}</Notice>}
      <input type="hidden" name="orderId" value={orderId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">New status
          <select name="status" required className="admin-input mt-1">{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        </label>
        <label className="text-sm">Message to customer (optional)
          <input name="note" maxLength={500} className="admin-input mt-1" placeholder="e.g. Payment received, thank you!" />
        </label>
        <label className="text-sm">Courier (when shipping)
          <input name="courier" maxLength={60} defaultValue={courier ?? ""} className="admin-input mt-1" placeholder="e.g. The Courier Guy" />
        </label>
        <label className="text-sm">Tracking number
          <input name="trackingNumber" maxLength={60} defaultValue={trackingNumber ?? ""} className="admin-input mt-1" />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="notify" defaultChecked /> Email the customer about this update</label>
      <AdminButton disabled={pending}>{pending ? "Updating…" : "Update order"}</AdminButton>
    </form>
  );
}

export function OrderNoteForm({ orderId }: { orderId: string }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(addOrderNoteAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-2">
      {state.error && <Notice kind="error">{state.error}</Notice>}
      <input type="hidden" name="orderId" value={orderId} />
      <label htmlFor="note-body" className="sr-only">Internal note</label>
      <textarea id="note-body" name="body" rows={3} required maxLength={2000} className="admin-input" placeholder="Add an internal note…" />
      <AdminButton variant="secondary" disabled={pending}>Add note</AdminButton>
    </form>
  );
}
