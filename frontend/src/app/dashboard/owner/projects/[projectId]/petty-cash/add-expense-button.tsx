"use client"

import { useFormStatus } from "react-dom"

export default function AddExpenseButton() {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-10 items-center justify-center rounded-lg bg-blue-600 px-5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-blue-600"
    >
      {pending ? "Adding..." : "+ Add Expense"}
    </button>
  )
}