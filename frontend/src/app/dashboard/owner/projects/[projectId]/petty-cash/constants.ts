export const categories = [
  {
    value: "refreshments",
    label: "Refreshments",
  },
  {
    value: "travel",
    label: "Travel",
  },
  {
    value: "office",
    label: "Office",
  },
  {
    value: "site_supplies",
    label: "Site Supplies",
  },
  {
    value: "communication",
    label: "Communication",
  },
]

export function formatAmount(
  amount: number
) {
  return new Intl.NumberFormat(
    "en-IN",
    {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }
  ).format(amount)
}
