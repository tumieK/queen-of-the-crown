"use client";
import Image from "next/image";
import { useActionState, useState } from "react";
import { imageCommandAction, replaceImageAction, type AdminState } from "@/app/admin/(panel)/actions";
import { Notice } from "./ui";

interface Img { id: string; url: string; alt: string }

export function ImageManager({ images }: { images: Img[] }) {
  if (images.length === 0) return <p className="text-sm text-muted">No images yet — upload some below. The first image is used as the main photo.</p>;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {images.map((im, i) => <ImageTile key={im.id} img={im} first={i === 0} last={i === images.length - 1} />)}
    </ul>
  );
}

function ImageTile({ img, first, last }: { img: Img; first: boolean; last: boolean }) {
  const [state, replace, pending] = useActionState<AdminState, FormData>(replaceImageAction, {});
  const [alt, setAlt] = useState(img.alt);
  return (
    <li className="overflow-hidden rounded-lg border border-sand bg-white">
      <div className="relative aspect-[4/5] bg-cream">
        <Image src={img.url} alt={img.alt} fill sizes="200px" className="object-cover" />
        {first && <span className="absolute left-2 top-2 rounded bg-onyx px-2 py-0.5 text-[0.65rem] text-ivory">Main image</span>}
      </div>
      <div className="space-y-2 p-2 text-xs">
        <form action={imageCommandAction} className="flex gap-1">
          <input type="hidden" name="imageId" value={img.id} />
          <input type="hidden" name="cmd" value="alt" />
          <label className="sr-only" htmlFor={`alt-${img.id}`}>Alt text</label>
          <input id={`alt-${img.id}`} name="alt" value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={150} className="admin-input px-2 py-1 text-xs" />
          <button className="rounded border border-sand px-2" disabled={alt === img.alt}>Save</button>
        </form>
        <div className="flex flex-wrap gap-1">
          <form action={imageCommandAction}><input type="hidden" name="imageId" value={img.id} /><input type="hidden" name="cmd" value="up" /><button disabled={first} className="rounded border border-sand px-2 py-1 disabled:opacity-30" aria-label="Move earlier">←</button></form>
          <form action={imageCommandAction}><input type="hidden" name="imageId" value={img.id} /><input type="hidden" name="cmd" value="down" /><button disabled={last} className="rounded border border-sand px-2 py-1 disabled:opacity-30" aria-label="Move later">→</button></form>
          <form action={imageCommandAction} onSubmit={(e) => { if (!confirm("Delete this image?")) e.preventDefault(); }}>
            <input type="hidden" name="imageId" value={img.id} /><input type="hidden" name="cmd" value="delete" />
            <button className="rounded border border-red-200 px-2 py-1 text-danger">Delete</button>
          </form>
        </div>
        <form action={replace} className="flex items-center gap-1">
          <input type="hidden" name="imageId" value={img.id} />
          <label className="flex-1 cursor-pointer truncate rounded border border-dashed border-sand px-2 py-1 text-center hover:border-onyx">
            {pending ? "Uploading…" : "Replace…"}
            <input type="file" name="image" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => e.currentTarget.form?.requestSubmit()} />
          </label>
        </form>
        {state.error && <Notice kind="error">{state.error}</Notice>}
      </div>
    </li>
  );
}
