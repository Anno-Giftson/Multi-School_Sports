"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { requestResetAction, type ResetRequestState } from "./actions";

const INITIAL_STATE: ResetRequestState = { error: null, sent: false };

export function ResetRequestForm() {
  const [state, formAction, pending] = useActionState(requestResetAction, INITIAL_STATE);

  if (state.sent) {
    return (
      <p className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        If that address has an account, a reset link is on its way. The link expires in one hour.
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-slate-700">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 shadow-sm focus:border-slate-900 focus:outline-none"
        />
      </div>
      {state.error ? (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}
