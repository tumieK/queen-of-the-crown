"use client";
import Image from "next/image";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";

interface Img { id: string; url: string; alt: string; width: number; height: number }

export function ProductGallery({ images, name }: { images: Img[]; name: string }) {
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  if (images.length === 0) {
    return <div className="flex aspect-[4/5] items-center justify-center bg-cream font-display text-2xl text-muted">{name}</div>;
  }
  const current = images[idx];
  const go = (d: number) => setIdx((i) => (i + d + images.length) % images.length);

  return (
    <div className="flex flex-col-reverse gap-4 lg:flex-row">
      {images.length > 1 && (
        <div className="flex gap-3 overflow-x-auto lg:w-20 lg:flex-col" role="tablist" aria-label="Product images">
          {images.map((im, i) => (
            <button
              key={im.id}
              role="tab"
              aria-selected={i === idx}
              aria-label={`Show image ${i + 1}`}
              onClick={() => setIdx(i)}
              className={cn("relative aspect-[4/5] w-16 shrink-0 overflow-hidden border transition-all duration-300 lg:w-full", i === idx ? "border-onyx" : "border-transparent opacity-60 hover:opacity-100")}
            >
              <Image src={im.url} alt="" fill sizes="80px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
      <div
        className="group relative aspect-[4/5] flex-1 cursor-zoom-in overflow-hidden bg-cream"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onMouseLeave={() => setZoom(null)}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={current.id}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            drag={images.length > 1 ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (info.offset.x < -60) go(1);
              else if (info.offset.x > 60) go(-1);
            }}
          >
            <Image
              src={current.url}
              alt={current.alt}
              fill
              priority={idx === 0}
              sizes="(min-width:1024px) 50vw, 100vw"
              className="object-cover transition-transform duration-300 ease-out max-md:pointer-events-none"
              style={zoom ? { transform: "scale(1.6)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
              draggable={false}
            />
          </motion.div>
        </AnimatePresence>
        {images.length > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Previous image" className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center bg-ivory/90 opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 max-md:opacity-100">‹</button>
            <button onClick={() => go(1)} aria-label="Next image" className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center bg-ivory/90 opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100 max-md:opacity-100">›</button>
            <p className="absolute bottom-3 right-3 bg-onyx/70 px-2 py-1 text-[0.65rem] tracking-widest text-ivory" aria-live="polite">{idx + 1} / {images.length}</p>
          </>
        )}
      </div>
    </div>
  );
}
