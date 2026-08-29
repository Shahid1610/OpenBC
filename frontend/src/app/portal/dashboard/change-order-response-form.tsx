"use client";

import { useState, useTransition } from "react";
import { submitChangeOrderResponse } from "./actions";

interface ChangeOrderResponseFormProps {
  changeOrderId: string;
}

export default function ChangeOrderResponseForm({
  changeOrderId,
}: ChangeOrderResponseFormProps) {
  const [response, setResponse] = useState<"approved" | "rejected" | null>(null);

  const [responseNotes, setResponseNotes] = useState("");

  const [error, setError] = useState<string | null>(null);

  const [success, setSuccess] = useState(false);

  const [isPending, startTransition] = useTransition();

  function handleSubmit() {
    setError(null);
    setSuccess(false);

    if (!response) {
      setError("Please choose approve or reject.");
      return;
    }

    startTransition(async () => {
      const result = await submitChangeOrderResponse({
        changeOrderId,
        response,
        responseNotes: responseNotes.trim() || null,
      });

      if (!result.success) {
        setError(result.error ?? "Unable to submit your response.");
        return;
      }

      setSuccess(true);
    });
  }

  return (
    <div className="mt-6 rounded-md border bg-muted/20 p-5">
      <h4 className="font-semibold">Your Response</h4>

      <p className="mt-1 text-sm text-muted-foreground">
        Review the change order details above and return your decision.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setResponse("approved")}
          disabled={isPending || success}
          aria-pressed={response === "approved"}
          className={`rounded-md border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
            response === "approved"
              ? "border-emerald-500 bg-emerald-500/10"
              : "hover:bg-muted"
          }`}
        >
          <p className="font-semibold">Approve</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Accept the change order as described.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setResponse("rejected")}
          disabled={isPending || success}
          aria-pressed={response === "rejected"}
          className={`rounded-md border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
            response === "rejected"
              ? "border-red-500 bg-red-500/10"
              : "hover:bg-muted"
          }`}
        >
          <p className="font-semibold">Reject</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Decline the change order as described.
          </p>
        </button>
      </div>

      <div className="mt-5">
        <label
          htmlFor={`change-order-notes-${changeOrderId}`}
          className="text-sm font-medium"
        >
          Response Notes
        </label>

        <textarea
          id={`change-order-notes-${changeOrderId}`}
          value={responseNotes}
          onChange={(event) => setResponseNotes(event.target.value)}
          disabled={isPending || success}
          rows={4}
          placeholder="Add any comments or instructions..."
          className="mt-2 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      {success && (
        <p role="status" className="mt-4 text-sm font-medium">
          Your response has been submitted successfully.
        </p>
      )}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={isPending || success}
        className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending
          ? "Submitting..."
          : success
            ? "Response Submitted"
            : "Submit Response"}
      </button>
    </div>
  );
}