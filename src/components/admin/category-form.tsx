"use client";
import { keepValues } from "@/components/ui/keep-values";
import { useActionState } from "react";
import { saveCategoryAction, deleteCategoryAction, type AdminState } from "@/app/admin/(panel)/actions";
import { AdminButton, Notice } from "./ui";

interface Cat { id: string; name: string; slug: string; description: string | null; sortOrder: number; isActive: boolean; productCount: number }

export function CategoryForm({ cat }: { cat?: Cat }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(saveCategoryAction, {});
  const [delState, del, deleting] = useActionState<AdminState, FormData>(deleteCategoryAction, {});
  const f = state.fields ?? {};
  return (
    <div className="space-y-2">
      <form action={action} onSubmit={keepValues(action)} className="grid gap-2 sm:grid-cols-[1fr_1fr_5rem]">
        {cat && <input type="hidden" name="id" value={cat.id} />}
        <label className="text-xs">Name *<input name="name" defaultValue={cat?.name} required maxLength={80} className="admin-input mt-1" />{f.name && <span className="text-danger">{f.name}</span>}</label>
        <label className="text-xs">URL slug<input name="slug" defaultValue={cat?.slug} maxLength={80} placeholder="auto" className="admin-input mt-1" />{f.slug && <span className="text-danger">{f.slug}</span>}</label>
        <label className="text-xs">Order<input name="sortOrder" type="number" min={0} defaultValue={cat?.sortOrder ?? 0} className="admin-input mt-1" /></label>
        <label className="text-xs sm:col-span-2">Description<input name="description" defaultValue={cat?.description ?? ""} maxLength={500} className="admin-input mt-1" /></label>
        <label className="text-xs">Cover image<input name="image" type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block w-full text-xs" /></label>
        <div className="flex items-center gap-4 sm:col-span-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={cat?.isActive ?? true} /> Visible on store</label>
          <AdminButton disabled={pending}>{pending ? "Saving…" : cat ? "Save" : "Create category"}</AdminButton>
        </div>
      </form>
      {cat && (
        <form action={del} onSubmit={(e) => { if (!confirm(`Delete category "${cat.name}"?`)) e.preventDefault(); }}>
          <input type="hidden" name="id" value={cat.id} />
          <button disabled={deleting || cat.productCount > 0} title={cat.productCount > 0 ? "Move or archive its products first" : undefined} className="text-xs text-danger hover:underline disabled:cursor-not-allowed disabled:text-muted disabled:no-underline">
            {cat.productCount > 0 ? `Contains ${cat.productCount} product(s) — cannot delete` : "Delete category"}
          </button>
        </form>
      )}
      {state.error && <Notice kind="error">{state.error}</Notice>}
      {state.message && <Notice kind="success">{state.message}</Notice>}
      {delState.error && <Notice kind="error">{delState.error}</Notice>}
    </div>
  );
}
