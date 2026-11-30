"use client";
import { keepValues } from "@/components/ui/keep-values";
import { useActionState, useState } from "react";
import { adjustStockAction, type AdminState } from "@/app/admin/(panel)/actions";

export function StockAdjust({ variantId, sku }: { variantId: string; sku: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<AdminState, FormData>(adjustStockAction, {});
  if (!open) return <button onClick={() => setOpen(true)} className="rounded-md border border-sand bg-white px-3 py-1 text-xs hover:border-onyx">Adjust</button>;
  return (
    <form action={action} onSubmit={keepValues(action)} className="flex min-w-[18rem] flex-wrap items-center gap-1.5" aria-label={`Adjust stock for ${sku}`}>
      <input type="hidden" name="variantId" value={variantId} />
      <select name="type" className="admin-input w-auto px-2 py-1 text-xs" aria-label="Adjustment type">
        <option value="RESTOCK">+ New stock arrived</option>
        <option value="MANUAL_INCREASE">+ Correction (increase)</option>
        <option value="MANUAL_DECREASE">− Correction (decrease)</option>
        <option value="DAMAGED">− Damaged / write-off</option>
        <option value="SET">= Set stock count to</option>
      </select>
      <input name="quantity" type="number" min={0} max={100000} required className="admin-input w-20 px-2 py-1 text-xs" aria-label="Quantity" />
      <input name="note" maxLength={300} placeholder="Note (optional)" className="admin-input w-36 px-2 py-1 text-xs" aria-label="Note" />
      <button disabled={pending} className="rounded-md bg-onyx px-3 py-1 text-xs text-ivory">{pending ? "…" : "Save"}</button>
      <button type="button" onClick={() => setOpen(false)} className="px-1 text-xs text-muted">Cancel</button>
      {state.error && <p className="w-full text-xs text-danger" role="alert">{state.error}</p>}
      {state.message && <p className="w-full text-xs text-success" role="status">{state.message}</p>}
    </form>
  );
}
