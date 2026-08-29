"use client";

import { useState, useTransition } from "react";
import { submitDecisionResponse } from "./actions";

interface DecisionOption {
  id: string;
  label: string;
  description: string | null;
  price_impact: number | null;
  schedule_impact_days: number | null;
}

interface DecisionResponseFormProps {
  decisionId: string;
  options: DecisionOption[];
}

export default function DecisionResponseForm({
  decisionId,
  options,
}: DecisionResponseFormProps) {
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);

  const [responseNotes, setResponseNotes] = useState("");

  const [error, setError] = useState<string | null>(null);

  const [success, setSuccess] = useState(false);

  const [isPending, startTransition] = useTransition();

  function handleSubmit() {
    setError(null);
    setSuccess(false);

    if (!selectedOptionId && !responseNotes.trim()) {
      setError("Please select an option or provide response notes.");
      return;
    }

    startTransition(async () => {
      const result = await submitDecisionResponse({
        decisionId,
        selectedOptionId,
        responseNotes: responseNotes.trim() || null,
      });

      if (!result.success) {
        setError(result.error ?? "Unable to submit response.");
        return;
      }

      setSuccess(true);
    });
  }

  return (
    <div className="mt-6 rounded-md border bg-muted/20 p-5">
      <h4 className="font-semibold">Your Response</h4>

      <p className="mt-1 text-sm text-muted-foreground">
        Select an option and optionally add notes.
      </p>

      {options.length > 0 && (
        <div className="mt-4 space-y-3">
          {options.map((option) => (
            <label
              key={option.id}
              className={`block cursor-pointer rounded-md border p-4 transition ${
                selectedOptionId === option.id
                  ? "border-primary bg-primary/5"
                  : "hover:bg-muted"
              }`}
            >
              <div className="flex gap-3">
                <input
                  type="radio"
                  name={`decision-${decisionId}`}
                  value={option.id}
                  checked={selectedOptionId === option.id}
                  onChange={() => setSelectedOptionId(option.id)}
                  disabled={isPending || success}
                  className="mt-1"
                />

                <div className="min-w-0 flex-1">
                  <p className="font-medium">{option.label}</p>

                  {option.description && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {option.description}
                    </p>
                  )}

                  {(option.price_impact !== null ||
                    option.schedule_impact_days !== null) && (
                    <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
                      {option.price_impact !== null && (
                        <span>Price impact: {option.price_impact}</span>
                      )}

                      {option.schedule_impact_days !== null && (
                        <span>
                          Schedule impact: {option.schedule_impact_days} days
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </label>
          ))}
        </div>
      )}

      <div className="mt-5">
        <label
          htmlFor={`decision-notes-${decisionId}`}
          className="text-sm font-medium"
        >
          Response Notes
        </label>

        <textarea
          id={`decision-notes-${decisionId}`}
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
