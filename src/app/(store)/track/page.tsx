import type { Metadata } from "next";
import { TrackForm } from "./track-form";
export const metadata: Metadata = { title: "Track your order", description: "Track your Queen of the Crown order with your reference number and email address." };
export default function TrackPage() {
  return (
    <div className="container-luxe max-w-3xl py-14 sm:py-20">
      <p className="eyebrow mb-3 text-center">Order tracking</p>
      <h1 className="text-center text-5xl">Where&apos;s my crown?</h1>
      <p className="mx-auto mt-4 max-w-md text-center text-muted">Enter your order reference (e.g. QOC-261124-7KQ4ZP) and the email address used at checkout.</p>
      <TrackForm />
    </div>
  );
}
