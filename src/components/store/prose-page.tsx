import { Reveal } from "@/components/motion/reveal";
export function ProsePage({ eyebrow, title, children }: { eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <>
      <section className="bg-gradient-to-br from-onyx via-plum-deep to-plum py-16 text-ivory sm:py-20">
        <div className="container-luxe max-w-3xl">
          <p className="eyebrow mb-3 text-gold-light">{eyebrow}</p>
          <h1 className="text-5xl sm:text-6xl">{title}</h1>
        </div>
      </section>
      <Reveal className="container-luxe max-w-3xl py-14">
        <div className="space-y-5 leading-relaxed text-ink/85 [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-3xl [&_h2]:text-onyx [&_li]:ml-5 [&_li]:list-disc [&_a]:underline">{children}</div>
      </Reveal>
    </>
  );
}
