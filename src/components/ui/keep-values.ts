"use client";
import { startTransition, type FormEvent } from "react";

/**
 * React 19 resets uncontrolled form fields after a form `action` completes, which would
 * wipe a customer's checkout details on a validation error. Submitting through onSubmit
 * keeps the values; the `action` prop is kept so forms still work without JavaScript.
 */
export function keepValues(action: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => action(fd));
  };
}
