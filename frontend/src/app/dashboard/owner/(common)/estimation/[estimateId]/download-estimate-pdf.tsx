"use client"

import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"
import { IconDownload, IconEye, IconPrinter } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"

import type { EstimateDetail } from "../actions"

type Props = {
  estimate: EstimateDetail
  companyName?: string
}

function formatCurrency(value: number | string | null | undefined) {
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0))
}

function formatDate(value?: string | null) {
  if (!value) return "-"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return "-"
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function fileDate() {
  const date = new Date()

  const day = String(date.getDate()).padStart(2, "0")

  const month = String(date.getMonth() + 1).padStart(2, "0")

  const year = date.getFullYear()

  return `${day}-${month}-${year}`
}

function safeFileName(value: string) {
  return value
    .trim()
    .replace(/[^a-zA-Z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

export default function EstimatePdfActions({
  estimate,
  companyName = "OpenBC",
}: Props) {
  function buildDoc() {
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    })

    const pageWidth = doc.internal.pageSize.getWidth()

    doc.setFont("helvetica", "bold")
    doc.setFontSize(20)

    doc.text(companyName, 15, 18)

    doc.setFont("helvetica", "normal")
    doc.setFontSize(10)

    doc.text("Construction Management", 15, 24)

    doc.setFont("helvetica", "bold")
    doc.setFontSize(18)

    doc.text("ESTIMATE / QUOTATION", pageWidth - 15, 18, {
      align: "right",
    })

    doc.setDrawColor(210)

    doc.line(15, 30, pageWidth - 15, 30)

    const y = 40

    doc.setFontSize(10)
    doc.setFont("helvetica", "bold")

    doc.text("Estimate No", 15, y)
    doc.text("Estimate Date", 15, y + 7)
    doc.text("Status", 15, y + 14)
    doc.text("Project Type", 15, y + 21)

    doc.setFont("helvetica", "normal")

    doc.text(`: ${estimate.estimate_number || "-"}`, 45, y)
    doc.text(`: ${formatDate(estimate.created_at)}`, 45, y + 7)
    doc.text(`: ${estimate.status.toUpperCase()}`, 45, y + 14)
    doc.text(`: ${estimate.project_type || "-"}`, 45, y + 21)

    doc.setFont("helvetica", "bold")

    doc.text("Client", 112, y)
    doc.text("Estimate", 112, y + 7)
    doc.text("Requested By", 112, y + 14)

    doc.setFont("helvetica", "normal")

    doc.text(`: ${estimate.client_name || "-"}`, 140, y)
    doc.text(`: ${estimate.title || "-"}`, 140, y + 7)
    doc.text(`: ${estimate.requested_by || "-"}`, 140, y + 14)

    const rows = estimate.categories.map((row) => [
      String(row.item_number),
      row.category,
      `INR ${formatCurrency(row.lump_sum)}`,
    ])

    autoTable(doc, {
      startY: 72,

      head: [["#", "Category", "Amount"]],

      body: rows,

      theme: "grid",

      styles: {
        font: "helvetica",
        fontSize: 9,
        cellPadding: 2.5,
        valign: "middle",
      },

      headStyles: {
        fontStyle: "bold",
      },

      columnStyles: {
        0: {
          halign: "center",
          cellWidth: 12,
        },

        2: {
          halign: "right",
          cellWidth: 60,
        },
      },

      margin: {
        left: 15,
        right: 15,
      },
    })

    let finalY = (
      doc as jsPDF & {
        lastAutoTable?: {
          finalY: number
        }
      }
    ).lastAutoTable?.finalY ?? 100

    let sqftTableStart = finalY + 14

    if (sqftTableStart > 250) {
      doc.addPage()
      sqftTableStart = 25
    }

    if (estimate.sqft_entries.length > 0) {
      const sqftRows = estimate.sqft_entries.map((row) => [
        String(row.item_number),
        row.description,
        formatCurrency(row.area_sqft),
        formatCurrency(row.rate_per_sqft),
        `INR ${formatCurrency(row.amount)}`,
      ])

      autoTable(doc, {
        startY: sqftTableStart,

        head: [["#", "Description", "Area (sq ft)", "Rate (₹/sq ft)", "Amount"]],

        body: sqftRows,

        theme: "grid",

        styles: {
          font: "helvetica",
          fontSize: 9,
          cellPadding: 2.5,
          valign: "middle",
        },

        headStyles: {
          fontStyle: "bold",
        },

        columnStyles: {
          0: {
            halign: "center",
            cellWidth: 12,
          },

          2: {
            halign: "right",
            cellWidth: 30,
          },

          3: {
            halign: "right",
            cellWidth: 38,
          },

          4: {
            halign: "right",
            cellWidth: 46,
          },
        },

        margin: {
          left: 15,
          right: 15,
        },
      })

      finalY = (
        doc as jsPDF & {
          lastAutoTable?: {
            finalY: number
          }
        }
      ).lastAutoTable?.finalY ?? sqftTableStart
    }

    const otherEntries = estimate.other_entries.filter(
      (row) => Number(row.amount) > 0
    )

    if (otherEntries.length > 0) {
      const otherRows = otherEntries.map((row) => [
        String(row.item_number),
        row.description,
        row.line_type === "percent_contract"
          ? `${formatCurrency(row.percent_value ?? 0)}% of contract`
          : "Fixed amount",
        `INR ${formatCurrency(row.amount)}`,
      ])

      let otherTableStart = finalY + 14

      if (otherTableStart > 250) {
        doc.addPage()
        otherTableStart = 25
      }

      autoTable(doc, {
        startY: otherTableStart,

        head: [["#", "Description", "Line", "Amount"]],

        body: otherRows,

        theme: "grid",

        styles: {
          font: "helvetica",
          fontSize: 9,
          cellPadding: 2.5,
          valign: "middle",
        },

        headStyles: {
          fontStyle: "bold",
        },

        columnStyles: {
          0: {
            halign: "center",
            cellWidth: 12,
          },

          2: {
            halign: "right",
            cellWidth: 42,
          },

          3: {
            halign: "right",
            cellWidth: 46,
          },
        },

        margin: {
          left: 15,
          right: 15,
        },
      })

      finalY = (
        doc as jsPDF & {
          lastAutoTable?: {
            finalY: number
          }
        }
      ).lastAutoTable?.finalY ?? otherTableStart
    }

    const grandTotal =
      estimate.categories.reduce(
        (sum, row) => sum + Number(row.lump_sum),
        0
      ) +
      estimate.sqft_entries.reduce(
        (sum, row) => sum + Number(row.amount),
        0
      ) +
      estimate.other_entries.reduce(
        (sum, row) => sum + Number(row.amount),
        0
      )

    let totalY = finalY + 10

    if (totalY > 250) {
      doc.addPage()
      totalY = 25
    }

    const labelX = 120
    const valueX = pageWidth - 15

    doc.setFont("helvetica", "normal")
    doc.setFontSize(10)

    doc.text("Estimate Total", labelX, totalY)

    doc.setFont("helvetica", "bold")
    doc.setFontSize(13)

    doc.text(
      `INR ${formatCurrency(grandTotal)}`,
      valueX,
      totalY,
      {
        align: "right",
      }
    )

    doc.setDrawColor(180)

    doc.line(labelX, totalY + 4, valueX, totalY + 4)

    const totalPages = doc.getNumberOfPages()

    for (let page = 1; page <= totalPages; page++) {
      doc.setPage(page)

      const pageHeight = doc.internal.pageSize.getHeight()

      doc.setDrawColor(220)

      doc.line(15, pageHeight - 18, pageWidth - 15, pageHeight - 18)

      doc.setFontSize(8)
      doc.setFont("helvetica", "normal")

      doc.text(
        `Generated on ${formatDate(new Date().toISOString())}`,
        15,
        pageHeight - 11
      )

      doc.text(
        `Page ${page} of ${totalPages}`,
        pageWidth - 15,
        pageHeight - 11,
        {
          align: "right",
        }
      )
    }

    return doc
  }

  function openPdfUrl(doc: jsPDF) {
    const url = doc.output("bloburl") as unknown as string
    window.open(url, "_blank", "noopener,noreferrer")
  }

  function viewPdf() {
    openPdfUrl(buildDoc())
  }

  function printPdf() {
    const doc = buildDoc()

    /* Trigger the print dialog straight after the PDF opens. */
    doc.autoPrint()
    openPdfUrl(doc)
  }

  function downloadPdf() {
    const doc = buildDoc()

    const estimateNumber = safeFileName(estimate.estimate_number || "EST")

    const estimateTitle = safeFileName(estimate.title || "Estimate")

    doc.save(`${estimateNumber}_${estimateTitle}_${fileDate()}.pdf`)
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        onClick={viewPdf}
        className="gap-2"
      >
        <IconEye className="h-4 w-4" />
        View
      </Button>

      <Button
        type="button"
        variant="outline"
        onClick={printPdf}
        className="gap-2"
      >
        <IconPrinter className="h-4 w-4" />
        Print
      </Button>

      <Button
        type="button"
        variant="outline"
        onClick={downloadPdf}
        className="gap-2"
      >
        <IconDownload className="h-4 w-4" />
        Export
      </Button>
    </div>
  )
}