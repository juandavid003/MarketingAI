"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { Button } from "./Button";

// Submit button for a server-action form: while the action runs (and until the
// browser leaves, when it redirects to another site) it shows a spinner and
// can't be clicked again.
export function SubmitButton({
  pendingLabel,
  children,
  disabled,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "type"> & { pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <Button {...props} type="submit" disabled={pending || disabled} aria-busy={pending}>
      {pending ? (
        <>
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
          <span role="status">{pendingLabel}</span>
        </>
      ) : (
        children
      )}
    </Button>
  );
}
