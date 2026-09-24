"use client"

import {
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { formatAmount } from "./constants"

type CategorySummary = {
  category: string
  label: string
  entries: number
  total: number
}

type Props = {
  categories: CategorySummary[]
  totalAmount: number
  children: ReactNode
}

const CATEGORY_COLORS:
  Record<string, string> = {
  site_supplies: "#059669",
  refreshments: "#d97706",
  office: "#7c3aed",
  communication: "#0891b2",
  travel: "#2563eb",
}

function getCategoryColor(
  category: string
) {
  return (
    CATEGORY_COLORS[
      category
    ] ?? "#64748b"
  )
}

function formatCompactAmount(
  amount: number
) {
  if (
    amount >=
    10000000
  ) {
    return `₹${(
      amount / 10000000
    ).toFixed(1)}Cr`
  }

  if (amount >= 100000) {
    return `₹${(
      amount / 100000
    ).toFixed(1)}L`
  }

  if (amount >= 1000) {
    const value =
      amount / 1000

    return `₹${
      Number.isInteger(
        value
      )
        ? value.toFixed(0)
        : value.toFixed(1)
    }K`
  }

  return `₹${amount.toLocaleString(
    "en-IN"
  )}`
}

function polarToCartesian(
  centerX: number,
  centerY: number,
  radius: number,
  angleInDegrees: number
) {
  const angleInRadians =
    ((angleInDegrees -
      90) *
      Math.PI) /
    180

  return {
    x:
      centerX +
      radius *
        Math.cos(
          angleInRadians
        ),

    y:
      centerY +
      radius *
        Math.sin(
          angleInRadians
        ),
  }
}

function describeArc(
  x: number,
  y: number,
  radius: number,
  startAngle: number,
  endAngle: number
) {
  const start =
    polarToCartesian(
      x,
      y,
      radius,
      endAngle
    )

  const end =
    polarToCartesian(
      x,
      y,
      radius,
      startAngle
    )

  const largeArcFlag =
    endAngle -
      startAngle <=
    180
      ? "0"
      : "1"

  return [
    "M",
    x,
    y,
    "L",
    start.x,
    start.y,
    "A",
    radius,
    radius,
    0,
    largeArcFlag,
    0,
    end.x,
    end.y,
    "Z",
  ].join(" ")
}

export default function PettyCashTabs({
  categories,
  totalAmount,
  children,
}: Props) {
  const [
    activeTab,
    setActiveTab,
  ] = useState<
    "log" | "category"
  >("log")

  const sortedCategories =
    useMemo(
      () =>
        [...categories]
          .filter(
            (item) =>
              item.total > 0
          )
          .sort(
            (a, b) =>
              b.total -
              a.total
          ),
      [categories]
    )

  const chartItems =
    useMemo(() => {
      return sortedCategories.reduce<
        Array<
          CategorySummary & {
            percentage: number
            startAngle: number
            endAngle: number
          }
        >
      >(
        (acc, item) => {
          const percentage =
            totalAmount > 0
              ? item.total /
                totalAmount
              : 0

          const angle =
            percentage * 360

          const prevEnd =
            acc.length > 0
              ? acc[acc.length - 1]
                  .endAngle
              : 0

          return [
            ...acc,
            {
              ...item,
              percentage,
              startAngle: prevEnd,
              endAngle:
                prevEnd + angle,
            },
          ]
        },
        []
      )
    }, [
      sortedCategories,
      totalAmount,
    ])

  const cx = 250
  const cy = 160
  const radius = 100

  return (
    <section className="overflow-hidden rounded-xl border bg-white">

      {/* TABS */}

      <div className="flex overflow-x-auto border-b px-3">
        <button
          type="button"
          onClick={() =>
            setActiveTab(
              "log"
            )
          }
          className={`flex h-14 shrink-0 items-center gap-2 border-b-2 px-4 text-sm font-medium ${
            activeTab ===
            "log"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-600 hover:text-gray-900"
          }`}
        >
          <span>☷</span>
          Expense Log
        </button>

        <button
          type="button"
          onClick={() =>
            setActiveTab(
              "category"
            )
          }
          className={`flex h-14 shrink-0 items-center gap-2 border-b-2 px-4 text-sm font-medium ${
            activeTab ===
            "category"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-gray-600 hover:text-gray-900"
          }`}
        >
          <span>◔</span>
          By Category
        </button>
      </div>

      {/* EXPENSE LOG */}

      {activeTab ===
        "log" &&
        children}

      {/* BY CATEGORY */}

      {activeTab ===
        "category" && (
        <div>
          {sortedCategories.length ===
          0 ? (
            <div className="p-12 text-center">
              <p className="font-medium text-gray-700">
                No category data
                available.
              </p>

              <p className="mt-1 text-sm text-gray-500">
                Add expenses to see
                category analysis.
              </p>
            </div>
          ) : (
            <>
              <div className="flex min-h-[330px] items-center justify-center border-b px-4 py-6">
                <div className="w-full max-w-[760px] overflow-x-auto">
                  <svg
                    viewBox="0 0 620 320"
                    className="mx-auto h-auto w-full max-w-[620px]"
                  >
                    {chartItems.length ===
                    1 ? (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={
                          radius
                        }
                        fill={getCategoryColor(
                          chartItems[0]
                            .category
                        )}
                      />
                    ) : (
                      chartItems.map(
                        (
                          item
                        ) => (
                          <path
                            key={
                              item.category
                            }
                            d={describeArc(
                              cx,
                              cy,
                              radius,
                              item.startAngle,
                              item.endAngle
                            )}
                            fill={getCategoryColor(
                              item.category
                            )}
                            stroke="#ffffff"
                            strokeWidth="1.5"
                          />
                        )
                      )
                    )}

                    {chartItems.map(
                      (
                        item
                      ) => {
                        const middleAngle =
                          (item.startAngle +
                            item.endAngle) /
                          2

                        const lineStart =
                          polarToCartesian(
                            cx,
                            cy,
                            radius +
                              3,
                            middleAngle
                          )

                        const lineEnd =
                          polarToCartesian(
                            cx,
                            cy,
                            radius +
                              28,
                            middleAngle
                          )

                        const textPoint =
                          polarToCartesian(
                            cx,
                            cy,
                            radius +
                              45,
                            middleAngle
                          )

                        const isRight =
                          textPoint.x >=
                          cx

                        return (
                          <g
                            key={`label-${item.category}`}
                          >
                            <line
                              x1={
                                lineStart.x
                              }
                              y1={
                                lineStart.y
                              }
                              x2={
                                lineEnd.x
                              }
                              y2={
                                lineEnd.y
                              }
                              stroke={getCategoryColor(
                                item.category
                              )}
                              strokeWidth="1"
                            />

                            <text
                              x={
                                textPoint.x
                              }
                              y={
                                textPoint.y
                              }
                              textAnchor={
                                isRight
                                  ? "start"
                                  : "end"
                              }
                              dominantBaseline="middle"
                              fill={getCategoryColor(
                                item.category
                              )}
                              fontSize="14"
                              fontWeight="500"
                            >
                              {
                                item.label
                              }{" "}
                              (
                              {formatCompactAmount(
                                item.total
                              )}
                              )
                            </text>
                          </g>
                        )
                      }
                    )}
                  </svg>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[750px] text-sm">
                  <thead className="border-b bg-gray-50">
                    <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                      <th className="px-4 py-3 font-medium">
                        Category
                      </th>

                      <th className="px-4 py-3 font-medium">
                        Entries
                      </th>

                      <th className="px-4 py-3 font-medium">
                        Total
                      </th>

                      <th className="px-4 py-3 font-medium">
                        % of Total
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {sortedCategories.map(
                      (
                        item
                      ) => {
                        const percentage =
                          totalAmount >
                          0
                            ? (item.total /
                                totalAmount) *
                              100
                            : 0

                        return (
                          <tr
                            key={
                              item.category
                            }
                            className="border-b last:border-b-0"
                          >
                            <td className="px-4 py-4">
                              <div className="flex items-center gap-2 font-medium text-gray-900">
                                <span
                                  className="h-2.5 w-2.5 rounded-sm"
                                  style={{
                                    backgroundColor:
                                      getCategoryColor(
                                        item.category
                                      ),
                                  }}
                                />

                                {
                                  item.label
                                }
                              </div>
                            </td>

                            <td className="px-4 py-4 text-gray-700">
                              {
                                item.entries
                              }
                            </td>

                            <td className="px-4 py-4 font-semibold text-gray-900">
                              {formatAmount(
                                item.total
                              )}
                            </td>

                            <td className="px-4 py-4">
                              <div className="flex min-w-[220px] items-center gap-3">
                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-200">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${percentage}%`,
                                      backgroundColor:
                                        getCategoryColor(
                                          item.category
                                        ),
                                    }}
                                  />
                                </div>

                                <span className="w-12 text-right font-semibold text-gray-900">
                                  {Math.round(
                                    percentage
                                  )}
                                  %
                                </span>
                              </div>
                            </td>
                          </tr>
                        )
                      }
                    )}
                  </tbody>

                  <tfoot>
                    <tr className="border-t bg-gray-50">
                      <td className="px-4 py-4 font-semibold text-gray-900">
                        Total
                      </td>

                      <td className="px-4 py-4 font-semibold text-gray-900">
                        {sortedCategories.reduce(
                          (
                            sum,
                            item
                          ) =>
                            sum +
                            item.entries,
                          0
                        )}
                      </td>

                      <td className="px-4 py-4 font-bold text-gray-900">
                        {formatAmount(
                          totalAmount
                        )}
                      </td>

                      <td className="px-4 py-4 font-semibold text-gray-900">
                        100%
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  )
}