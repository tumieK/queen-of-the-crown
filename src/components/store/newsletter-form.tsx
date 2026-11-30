"use client";
import { useActionState, useId } from "react";
import { motion, AnimatePresence } from "motion/react";
import { newsletterAction, type ActionState } from "@/app/(store)/actions";
import { Button } from "@/components/ui/button";

export function NewsletterForm({ dark = true }: { dark?: boolean }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(newsletterAction, {});
  const id = useId();
  return (
    <div>
      <AnimatePresence mode="wait">
        {state.ok ? (
          <motion.p key="ok" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={dark ? "text-champagne" : "text-success"} role="status">
            {state.message}
          </motion.p>
        ) : (
          <motion.form key="form" action={action} className="flex flex-col gap-3 sm:flex-row" exit={{ opacity: 0 }}>
            <label htmlFor={id} className="sr-only">Email address</label>
            <input
              id={id}
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
              placeholder="Your email address"
              className={dark ? "w-full border border-ivory/25 bg-transparent px-4 py-3 text-ivory placeholder:text-ivory/50 focus:border-gold focus:outline-none" : "field-input"}
            />
            <input type="text" name="company" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
            <Button type="submit" variant="gold" loading={pending} className="shrink-0">Join</Button>
          </motion.form>
        )}
      </AnimatePresence>
      {state.error && <p className="mt-2 text-sm text-blush" role="alert">{state.error}</p>}
    </div>
  );
}
