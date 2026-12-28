import React from "react";
import { FiDownload } from "react-icons/fi";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const formatDate = (value) => {
  if (!value) return null;

  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);

  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

// Place earnings and deductions side by side, followed by their totals.
const pairSalaryRows = (earnings, deductions, totals) => {
  const rows = Array.from(
    { length: Math.max(earnings.length, deductions.length) },
    (_, index) => [
      ...(earnings[index] || ["", ""]),
      ...(deductions[index] || ["", ""]),
    ]
  );

  return [...rows, totals];
};

/*
  Pass "payslip" for a finalized payslip with its full salary details.
  Pass "statement" when the employee payslips API returns only the totals.
*/
const PayslipPDF = ({
  payslip,
  department,
  showDepartment = true,
  label,
  statement,
  onDownloaded,
  onError,
  className = "",
}) => {
  const employee = payslip
    ? {
        id: payslip.employee_id,
        name: payslip.employee_name,
        designation: payslip.designation,
        department,
        gross: payslip.gross_salary,
        deductions: payslip.total_deductions,
        netPay: payslip.net_pay,
      }
    : {
        ...statement.employee,
        gross: statement.gross,
        deductions: statement.deductions,
        netPay: statement.netPay,
      };
  const selectedMonth = payslip ? payslip.month_label : statement.month;

  // The employee API returns only finalized payslips.
  const isFinalized =
    !payslip || payslip.status?.toLowerCase() === "finalized";

  const createPDF = async () => {
    if (!isFinalized) return;

    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    // ============================================================
    // MSS TECHNO PALETTE
    // ============================================================
    const GREEN = [77, 139, 79];
    const BROWN = [107, 45, 26];
    const DARK_BROWN = [75, 31, 18];
    const IVORY = [248, 246, 242];
    const WHITE = [255, 255, 255];
    const BORDER = [178, 178, 178];
    const LIGHT_BORDER = [210, 210, 210];
    const TEXT = [55, 55, 55];
    const MUTED = [105, 105, 105];
    const LIGHT_BROWN = [248, 240, 236];

    const margin = 10;
    const contentWidth = pageWidth - margin * 2;
    const FOOTER_SPACE = 24;

    const text = (value) => {
      if (
        value === null ||
        value === undefined ||
        value === ""
      ) {
        return "—";
      }

      return String(value);
    };

    /*
      jsPDF's built-in Helvetica font does not reliably render ₹.
      Therefore Rs. is used in the generated PDF.
    */
    const money = (value) => {
      const amount = Number(value || 0);

      return `Rs. ${amount.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    };

    const month = String(selectedMonth || "").toUpperCase();
    const attendance = payslip?.attendance;
    const lossOfPay = payslip?.loss_of_pay;

    // ============================================================
    // TABLE CONTENT
    // ============================================================
    const toLines = (lines) =>
      lines.map((line) => [line.label, money(line.amount)]);

    const fullDetailRows = payslip
      ? [
          [
            "Employee ID",
            text(employee.id),
            "Pay Period",
            text(selectedMonth),
            "Department",
            text(department),
          ],
          [
            "Employee Name",
            text(employee.name),
            "Working Days",
            text(attendance.working_days),
            "Designation",
            text(employee.designation),
          ],
          [
            "Joining Date",
            text(formatDate(payslip.joining_date)),
            "Paid Days",
            text(attendance.paid_days),
            "Finalized By",
            text(payslip.finalized_by),
          ],
          [
            "Status",
            "Finalized",
            "LOP Days",
            text(attendance.lop_days),
            "Finalized On",
            text(formatDate(payslip.finalized_at)),
          ],
        ]
      : null;

    // Without the department, the status moves up to fill its place.
    if (fullDetailRows && !showDepartment) {
      fullDetailRows[0].splice(4, 2, "Designation", text(employee.designation));
      fullDetailRows[1].splice(4, 2, "Status", "Finalized");
      fullDetailRows[3].splice(0, 2, "", "");
    }

    const detailRows =
      fullDetailRows || [
          [
            "Employee ID",
            text(employee.id),
            "Pay Period",
            text(statement.payPeriod),
            "Designation",
            text(employee.designation),
          ],
          [
            "Employee Name",
            text(employee.name),
            "Working Days",
            text(statement.workingDays),
            "Status",
            text(statement.status),
          ],
          [
            "",
            "",
            "Paid Days",
            text(statement.paidDays),
            "Generated On",
            text(statement.generatedDate),
          ],
        ];

    const salaryRows = payslip
      ? pairSalaryRows(toLines(payslip.earnings), toLines(payslip.deductions), [
          "Gross Salary",
          money(payslip.gross_salary),
          "Total Deductions",
          money(payslip.total_deductions),
        ])
      : [
          [
            "Gross Salary",
            money(employee.gross),
            "Total Deductions",
            employee.deductions === undefined
              ? text()
              : money(employee.deductions),
          ],
        ];

    const summaryRows = payslip
      ? [
          [
            "Fixed Gross",
            money(payslip.fixed_gross),
            "Present Days",
            text(attendance.present_days),
          ],
          [
            "Gross Salary",
            money(payslip.gross_salary),
            "Paid Leave Days",
            text(attendance.paid_leave_days),
          ],
          [
            "Loss of Pay",
            lossOfPay ? money(lossOfPay.amount) : "—",
            "Unpaid Leave Days",
            text(attendance.unpaid_leave_days),
          ],
          [
            "Total Deductions",
            money(payslip.total_deductions),
            "Missing Timesheet Days",
            text(attendance.missing_timesheet_days),
          ],
          [
            "Net Pay",
            money(payslip.net_pay),
            "LOP Days",
            text(attendance.lop_days),
          ],
        ]
      : [];

    // ============================================================
    // LOAD MSS TECHNO LOGO
    // ============================================================
    const loadLogo = () =>
      new Promise((resolve) => {
        try {
          const image = new Image();

          image.onload = () => {
            try {
              const canvas = document.createElement("canvas");

              canvas.width =
                image.naturalWidth || image.width;

              canvas.height =
                image.naturalHeight || image.height;

              const context = canvas.getContext("2d");

              if (!context) {
                resolve(null);
                return;
              }

              context.drawImage(image, 0, 0);

              resolve(
                canvas.toDataURL("image/png")
              );
            } catch {
              resolve(null);
            }
          };

          image.onerror = () => resolve(null);

          /*
            Put your MSS logo here:
            public/MSSLogowithoutbg.png
          */
          image.src = "/MSSLogowithoutbg.png";
        } catch {
          resolve(null);
        }
      });

    const logoData = await loadLogo();

    // ============================================================
    // WHITE A4 PAGE
    // ============================================================
    const drawPage = () => {
      doc.setFillColor(...WHITE);
      doc.rect(
        0,
        0,
        pageWidth,
        pageHeight,
        "F"
      );

      // Reference-style outer border.
      doc.setDrawColor(...LIGHT_BORDER);
      doc.setLineWidth(0.3);

      doc.rect(
        6,
        6,
        pageWidth - 12,
        pageHeight - 12
      );
    };

    // Continue on a new page when a block would reach the footer.
    const reserveSpace = (y, height) => {
      if (y + height <= pageHeight - FOOTER_SPACE) return y;

      doc.addPage();
      drawPage();
      return 14;
    };

    // Draw the border on pages added by a long table.
    const tablePaging = {
      margin: {
        left: margin,
        right: margin,
        top: 14,
        bottom: FOOTER_SPACE,
      },
      willDrawPage: (data) => {
        if (data.pageNumber > 1) drawPage();
      },
    };

    // ============================================================
    // WATERMARK
    // ============================================================
    // The full logo, drawn over the content because the tables have solid
    // backgrounds that would hide it.
    const drawWatermark = () => {
      if (!logoData) return;

      const logoSize = pageWidth - margin * 2;

      doc.saveGraphicsState();
      doc.setGState(new doc.GState({ opacity: 0.12 }));

      try {
        doc.addImage(
          logoData,
          "PNG",
          (pageWidth - logoSize) / 2,
          (pageHeight - logoSize) / 2,
          logoSize,
          logoSize,
          undefined,
          "FAST"
        );
      } catch {
        // Continue without the watermark if the logo cannot be rendered.
      }

      doc.restoreGraphicsState();
    };

    drawPage();

    // ============================================================
    // HEADER
    // ============================================================
    doc.setTextColor(...DARK_BROWN);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);

    doc.text(
      "Payslip",
      margin,
      17
    );

    doc.setTextColor(...TEXT);
    doc.setFontSize(8.5);

    doc.text(
      month,
      margin,
      23
    );

    // MSS Techno logo.
    if (logoData) {
      try {
        doc.addImage(
          logoData,
          "PNG",
          pageWidth - margin - 18,
          9,
          18,
          18,
          undefined,
          "FAST"
        );
      } catch {
        // Continue without image if browser/PDF cannot render it.
      }
    }

    doc.setTextColor(...BROWN);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.2);

    doc.text(
      "MSS TECHNO",
      pageWidth - margin,
      30,
      {
        align: "right",
      }
    );

    // ============================================================
    // EMPLOYEE NAME STRIP
    // ============================================================
    doc.setFillColor(...IVORY);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);

    doc.rect(
      margin,
      34,
      contentWidth,
      8,
      "FD"
    );

    doc.setTextColor(...DARK_BROWN);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);

    doc.text(
      text(employee.name),
      margin + 3,
      39.2
    );

    doc.setTextColor(...MUTED);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.7);

    doc.text(
      `${text(employee.id)}  •  ${text(employee.designation)}`,
      pageWidth - margin - 3,
      39.2,
      {
        align: "right",
      }
    );

    // ============================================================
    // EMPLOYEE / PAYMENT / ROLE DETAILS
    // ============================================================
    autoTable(doc, {
      startY: 43,

      margin: {
        left: margin,
        right: margin,
      },

      tableWidth: contentWidth,
      theme: "grid",

      styles: {
        font: "helvetica",
        fontSize: 6.7,
        textColor: TEXT,
        lineColor: BORDER,
        lineWidth: 0.22,
        cellPadding: 1.8,
        minCellHeight: 5.6,
        valign: "middle",
      },

      headStyles: {
        fillColor: GREEN,
        textColor: WHITE,
        fontStyle: "bold",
        fontSize: 7,
        cellPadding: 1.8,
        halign: "left",
      },

      columnStyles: {
        0: {
          cellWidth: contentWidth * 0.17,
          fontStyle: "bold",
        },

        1: {
          cellWidth: contentWidth * 0.17,
        },

        2: {
          cellWidth: contentWidth * 0.17,
          fontStyle: "bold",
        },

        3: {
          cellWidth: contentWidth * 0.17,
        },

        4: {
          cellWidth: contentWidth * 0.16,
          fontStyle: "bold",
        },

        5: {
          cellWidth: contentWidth * 0.16,
        },
      },

      head: [
        [
          {
            content: "Employee Details",
            colSpan: 2,
          },

          {
            content: "Payment & Leave Details",
            colSpan: 2,
          },

          {
            content: "Role Details",
            colSpan: 2,
          },
        ],
      ],

      body: detailRows,
    });

    // ============================================================
    // EARNINGS + DEDUCTIONS
    // ============================================================
    const salaryStart =
      doc.lastAutoTable.finalY + 4;

    autoTable(doc, {
      startY: salaryStart,
      ...tablePaging,

      tableWidth: contentWidth,
      theme: "grid",

      styles: {
        font: "helvetica",
        fontSize: 6.9,
        textColor: TEXT,
        lineColor: BORDER,
        lineWidth: 0.22,
        cellPadding: 2,
        minCellHeight: 6.1,
        valign: "middle",
      },

      headStyles: {
        fillColor: GREEN,
        textColor: WHITE,
        fontStyle: "bold",
        fontSize: 7.1,
        cellPadding: 2,
      },

      columnStyles: {
        0: {
          cellWidth: contentWidth * 0.28,
        },

        1: {
          cellWidth: contentWidth * 0.20,
          halign: "right",
        },

        2: {
          cellWidth: contentWidth * 0.32,
        },

        3: {
          cellWidth: contentWidth * 0.20,
          halign: "right",
        },
      },

      head: [
        [
          "Earnings",
          "Current",
          "Deductions",
          "Amount",
        ],
      ],

      body: salaryRows,

      didParseCell: (data) => {
        // Align the amount headings with their values.
        if (
          data.section === "head" &&
          data.column.index % 2 === 1
        ) {
          data.cell.styles.halign = "right";
        }

        if (
          data.section === "body" &&
          data.row.index === salaryRows.length - 1
        ) {
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.fillColor = IVORY;
        }

        if (
          data.section === "body" &&
          data.row.index === salaryRows.length - 1 &&
          (
            data.column.index === 2 ||
            data.column.index === 3
          )
        ) {
          data.cell.styles.fillColor = LIGHT_BROWN;
        }
      },
    });

    // ============================================================
    // TOTALS
    // ============================================================
    // Keep the totals and net pay together.
    const totalsY = reserveSpace(
      doc.lastAutoTable.finalY + 4,
      24
    );

    const half = contentWidth / 2;
    const totalsH = 9;

    // Not needed when the table above only has the totals.
    if (payslip) {
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.25);

      doc.setFillColor(...IVORY);

      doc.rect(
        margin,
        totalsY,
        half,
        totalsH,
        "FD"
      );

      doc.setFillColor(...LIGHT_BROWN);

      doc.rect(
        margin + half,
        totalsY,
        half,
        totalsH,
        "FD"
      );

      doc.setTextColor(...TEXT);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);

      doc.text(
        "Total Earnings",
        margin + 3,
        totalsY + 5.8
      );

      doc.text(
        money(employee.gross),
        margin + half - 3,
        totalsY + 5.8,
        {
          align: "right",
        }
      );

      doc.text(
        "Total Deductions",
        margin + half + 3,
        totalsY + 5.8
      );

      doc.text(
        money(employee.deductions),
        pageWidth - margin - 3,
        totalsY + 5.8,
        {
          align: "right",
        }
      );
    }

    // ============================================================
    // NET PAY
    // ============================================================
    const netY = payslip
      ? totalsY + totalsH + 4
      : totalsY;

    const netLabelW = 40;
    const netValueW = 55;

    const netX =
      pageWidth -
      margin -
      netLabelW -
      netValueW;

    doc.setFillColor(...GREEN);

    doc.rect(
      netX,
      netY,
      netLabelW,
      11,
      "F"
    );

    doc.setFillColor(...WHITE);
    doc.setDrawColor(...BORDER);

    doc.rect(
      netX + netLabelW,
      netY,
      netValueW,
      11,
      "FD"
    );

    doc.setTextColor(...WHITE);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);

    doc.text(
      "NET PAY",
      netX + 5,
      netY + 7
    );

    doc.setTextColor(...DARK_BROWN);
    doc.setFontSize(10);

    doc.text(
      money(employee.netPay),
      netX +
        netLabelW +
        netValueW -
        4,
      netY + 7,
      {
        align: "right",
      }
    );

    // ============================================================
    // PAYROLL SUMMARY
    // ============================================================
    if (payslip) {
      const summaryY = reserveSpace(
        netY + 16,
        7 + summaryRows.length * 6.5
      );

      const summaryWidth =
        contentWidth * 0.72;

      autoTable(doc, {
        startY: summaryY,

        margin: {
          left: margin,
        },

        tableWidth: summaryWidth,
        theme: "grid",

        styles: {
          font: "helvetica",
          fontSize: 6.6,
          textColor: TEXT,
          lineColor: BORDER,
          lineWidth: 0.22,
          cellPadding: 1.8,
          minCellHeight: 5.6,
        },

        headStyles: {
          fillColor: BROWN,
          textColor: WHITE,
          fontStyle: "bold",
          fontSize: 6.8,
        },

        columnStyles: {
          0: {
            cellWidth: summaryWidth * 0.25,
            fontStyle: "bold",
          },

          1: {
            cellWidth: summaryWidth * 0.25,
          },

          2: {
            cellWidth: summaryWidth * 0.25,
            fontStyle: "bold",
          },

          3: {
            cellWidth: summaryWidth * 0.25,
          },
        },

        head: [
          [
            "Payroll Summary",
            "Value",
            "Attendance",
            "Value",
          ],
        ],

        body: summaryRows,

        didParseCell: (data) => {
          if (
            data.section === "body" &&
            data.row.index === summaryRows.length - 1
          ) {
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.fillColor = IVORY;
          }
        },
      });
    }

    // ============================================================
    // NOTES AND REMARKS
    // ============================================================
    const notes = payslip
      ? [...(payslip.notes || []), payslip.remarks].filter(Boolean)
      : [];

    if (notes.length) {
      autoTable(doc, {
        startY: reserveSpace(doc.lastAutoTable.finalY + 5, 14),
        ...tablePaging,
        tableWidth: contentWidth,
        theme: "grid",
        styles: {
          font: "helvetica",
          fontSize: 6.9,
          textColor: TEXT,
          lineColor: BORDER,
          lineWidth: 0.22,
          cellPadding: 2,
        },
        headStyles: {
          fillColor: BROWN,
          textColor: WHITE,
          fontStyle: "bold",
        },
        head: [["Notes and Remarks"]],
        // The built-in PDF font has no rupee sign.
        body: notes.map((note) => [note.replace(/₹\s*/g, "Rs. ")]),
      });
    }

    // ============================================================
    // FOOTER
    // ============================================================
    const footerY =
      pageHeight - 18;

    const pageCount = doc.getNumberOfPages();

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      doc.setPage(pageNumber);

      drawWatermark();

      doc.setDrawColor(...LIGHT_BORDER);
      doc.setLineWidth(0.2);

      doc.line(
        margin,
        footerY - 4,
        pageWidth - margin,
        footerY - 4
      );

      doc.setTextColor(...MUTED);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.2);

      doc.text(
        "This payslip is generated from the MSS Techno payroll system.",
        margin,
        footerY
      );

      doc.text(
        `Generated for ${text(employee.name)} • ${selectedMonth}`,
        pageWidth - margin,
        footerY,
        {
          align: "right",
        }
      );

      doc.setTextColor(...BROWN);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);

      doc.text(
        "MSS TECHNO",
        margin,
        footerY + 6
      );

      if (pageCount > 1) {
        doc.text(
          `Page ${pageNumber} of ${pageCount}`,
          pageWidth - margin,
          footerY + 6,
          {
            align: "right",
          }
        );
      }
    }

    // ============================================================
    // FILE NAME + DOWNLOAD
    // ============================================================
    const safeName = String(employee.name || "Employee")
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "");

    const safeMonth = String(selectedMonth || "")
      .replace(/\s+/g, "-");

    doc.save(
      `${safeName}-${safeMonth}-MSS-Techno-Payslip.pdf`
    );

    if (typeof onDownloaded === "function") {
      onDownloaded(employee);
    }
  };

  const downloadPDF = async () => {
    try {
      await createPDF();
    } catch (error) {
      if (!onError) throw error;
      onError(error);
    }
  };

  return (
    <button
      type="button"
      onClick={downloadPDF}
      disabled={!isFinalized}
      className={
        className ||
        "w-9 h-9 shrink-0 rounded-lg border border-emerald-200 text-emerald-700 bg-emerald-50 flex items-center justify-center hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed"
      }
      title="Download Payslip PDF"
    >
      <FiDownload size={14} />
      {label}
    </button>
  );
};

export default PayslipPDF;
