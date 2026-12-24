import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FiAlertCircle,
  FiArrowLeft,
  FiArrowRight,
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiClock,
  FiDollarSign,
  FiEdit2,
  FiFileText,
  FiInfo,
  FiLoader,
  FiLock,
  FiPlus,
  FiRefreshCw,
  FiTrash2,
  FiUserCheck,
  FiUsers,
} from "react-icons/fi";

import api from "../api/axios";
import ApiErrorModal from "../container/ApiErrorModal";
import PayslipPDF from "../container/PayslipPDF";
import SearchBox from "../container/SearchBox";
import { getApiErrorMessage } from "../utils/apiErrorHandler";
import { canManagePayroll } from "../utils/payrollPermissions";
import { Dropdown } from "./HRDashboardPage";

const PAGE_SIZE = 10;
const FETCH_PAGE_SIZE = 100;
const MONTH_OPTION_COUNT = 12;

const cardClass = "rounded-2xl border border-slate-200 bg-white shadow-sm";
const inputClass =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-green-700 focus:ring-2 focus:ring-green-100";
const primaryButton =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-green-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButton =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

/* =========================================================
   HELPERS
   ========================================================= */

const toMonthKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

// Current month first, followed by the previous months.
const getMonthOptions = () => {
  const now = new Date();

  return Array.from({ length: MONTH_OPTION_COUNT }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);

    return {
      value: toMonthKey(date),
      label: date.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
    };
  });
};

const currency = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// Date-only values are parsed as local dates to avoid a timezone shift.
const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);

  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
      });
};

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

const isPayslipFinalized = (payslip) =>
  payslip?.status?.toLowerCase() === "finalized";

// The backend explains 4xx errors, for example a month that is not finalized.
const getErrorText = (error, fallback) => {
  const status = error?.response?.status;
  const detail = error?.response?.data?.detail;

  if (status >= 400 && status < 500 && status !== 401) {
    if (typeof detail === "string" && detail) return detail;

    if (Array.isArray(detail)) {
      const messages = detail.map((item) => item?.msg).filter(Boolean);
      if (messages.length) return messages.join(". ");
    }
  }

  return getApiErrorMessage(error, fallback);
};

const getPayslipKey = (code, month) => `${code}|${month}`;

const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// One response per month supplies the employee list and the cards.
const fetchEmployees = async (month) => {
  const employees = [];
  let summary = null;
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const { data } = await api.get("/hr/dashboard/summary", {
      params: { month, status: "all", page, page_size: FETCH_PAGE_SIZE },
    });

    summary = summary || data;
    totalPages = data.finalization_activity.total_pages;
    employees.push(...data.finalization_activity.items);
    page += 1;
  }

  return { summary, employees };
};

/* ---------- Form values ---------- */

const toStructureForm = (structure, month) => ({
  basic: structure ? String(structure.basic) : "",
  hra: String(structure?.hra ?? 0),
  allowances: String(structure?.allowances ?? 0),
  pf_percent: String(structure?.pf_percent ?? 12),
  professional_tax: String(structure?.professional_tax ?? 0),
  other_deductions: (structure?.other_deductions || []).map((item) => ({
    name: item.name,
    amount: String(item.amount),
  })),
  effective_from: structure?.effective_from || `${month}-01`,
});

const toPayslipForm = (payslip) => {
  const toRows = (lines) =>
    lines.map((line) => ({ name: line.label, amount: String(line.amount) }));

  return {
    earnings: toRows(payslip.earnings),
    deductions: toRows(payslip.deductions),
    remarks: payslip.remarks || "",
  };
};

const getAmountError = (value) => {
  if (String(value).trim() === "") return "Enter an amount.";

  const amount = Number(value);

  return Number.isFinite(amount) && amount >= 0
    ? null
    : "Enter 0 or a higher amount.";
};

const getRowsError = (rows) => {
  if (rows.some((row) => !row.name.trim())) return "Enter a name for each line.";
  if (rows.some((row) => getAmountError(row.amount))) {
    return "Enter 0 or a higher amount for each line.";
  }

  return null;
};

const withoutEmpty = (errors) =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message));

const validateStructure = (form) =>
  withoutEmpty({
    basic:
      getAmountError(form.basic) ||
      (Number(form.basic) === 0 ? "Basic salary must be more than 0." : null),
    hra: getAmountError(form.hra),
    allowances: getAmountError(form.allowances),
    pf_percent:
      getAmountError(form.pf_percent) ||
      (Number(form.pf_percent) > 100 ? "PF cannot be more than 100%." : null),
    professional_tax: getAmountError(form.professional_tax),
    other_deductions: getRowsError(form.other_deductions),
    effective_from: form.effective_from ? null : "Select a date.",
  });

const validatePayslip = (form) =>
  withoutEmpty({
    earnings: form.earnings.length
      ? getRowsError(form.earnings)
      : "Keep at least one earning.",
    deductions: getRowsError(form.deductions),
  });

const toStructureBody = (form) => ({
  basic: Number(form.basic),
  hra: Number(form.hra),
  allowances: Number(form.allowances),
  pf_percent: Number(form.pf_percent),
  professional_tax: Number(form.professional_tax),
  other_deductions: form.other_deductions.map((row) => ({
    name: row.name.trim(),
    amount: Number(row.amount),
  })),
  effective_from: form.effective_from,
});

// The API expects only the parts HR changed.
const toPayslipBody = (form, payslip) => {
  const original = toPayslipForm(payslip);
  const toLines = (rows) =>
    rows.map((row) => ({ label: row.name.trim(), amount: Number(row.amount) }));
  const body = {};

  if (!isSame(form.earnings, original.earnings)) {
    body.earnings = toLines(form.earnings);
  }
  if (!isSame(form.deductions, original.deductions)) {
    body.deductions = toLines(form.deductions);
  }
  if (form.remarks !== original.remarks) body.remarks = form.remarks.trim();

  return body;
};

/* =========================================================
   SMALL COMPONENTS
   ========================================================= */

const StatusBadge = ({ done, children }) => (
  <span
    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${
      done
        ? "border-green-200 bg-green-50 text-green-800"
        : "border-amber-200 bg-amber-50 text-amber-800"
    }`}
  >
    {done ? <FiCheckCircle size={12} /> : <FiClock size={12} />}
    {children}
  </span>
);

const SummaryCard = ({ icon, label, value, description }) => (
  <div className={`${cardClass} p-4 sm:p-5`}>
    <div className="flex items-start justify-between gap-2">
      <div>
        <p className="text-sm text-slate-600">{label}</p>
        <p className="mt-1.5 text-2xl font-bold text-[#301E0F]">{value}</p>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-800">
        {icon}
      </div>
    </div>
  </div>
);

const InfoItem = ({ label, value }) => (
  <div className="min-w-0">
    <p className="text-xs font-medium text-slate-500">{label}</p>
    <p className="mt-1 break-words text-sm font-semibold text-slate-900">
      {value ?? "-"}
    </p>
  </div>
);

const Notice = ({ tone = "amber", icon, title, children, action }) => {
  const tones = {
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    green: "border-green-200 bg-green-50 text-green-900",
    slate: "border-slate-200 bg-slate-50 text-slate-800",
  };

  return (
    <div
      className={`flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between ${tones[tone]}`}
    >
      <div className="flex gap-3">
        <span className="mt-0.5 shrink-0">{icon}</span>
        <div>
          <p className="text-sm font-bold">{title}</p>
          {children && <div className="mt-1 text-sm leading-5">{children}</div>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};

const Skeleton = ({ rows = 5 }) => (
  <div className={`${cardClass} animate-pulse space-y-4 p-6`} aria-hidden="true">
    <div className="h-5 w-48 rounded bg-slate-200" />
    {Array.from({ length: rows }, (_, index) => (
      <div key={index} className="h-11 rounded-xl bg-slate-100" />
    ))}
  </div>
);

const FieldError = ({ message }) =>
  message ? (
    <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
      {message}
    </p>
  ) : null;

const FormField = ({ label, hint, error, ...inputProps }) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-semibold text-slate-800">
      {label}
    </span>
    <input
      {...inputProps}
      aria-invalid={Boolean(error)}
      className={`${inputClass} ${error ? "border-red-400" : ""}`}
    />
    {hint && <span className="mt-1.5 block text-xs text-slate-500">{hint}</span>}
    <FieldError message={error} />
  </label>
);

// Name and amount lines: other deductions, payslip earnings and deductions.
const LinesEditor = ({ title, addLabel, rows, error, onChange }) => {
  const updateRow = (index, field, value) =>
    onChange(
      rows.map((row, rowIndex) =>
        rowIndex === index ? { ...row, [field]: value } : row
      )
    );

  return (
    <div>
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        <button
          type="button"
          onClick={() => onChange([...rows, { name: "", amount: "" }])}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-semibold text-green-800 hover:bg-green-50"
        >
          <FiPlus size={14} /> {addLabel}
        </button>
      </div>

      {rows.length === 0 && (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-500">
          No lines added.
        </p>
      )}

      <div className="space-y-2.5 max-sm:space-y-5">
        {rows.map((row, index) => (
          <div key={index} className="flex items-center gap-2 max-sm:flex-wrap">
            <input
              aria-label={`${title} name ${index + 1}`}
              placeholder="Name"
              value={row.name}
              onChange={(event) => updateRow(index, "name", event.target.value)}
              className={`${inputClass} min-w-0 flex-1 max-sm:basis-full`}
            />
            <div className="w-32 shrink-0 max-sm:flex-1">
              <input
                type="number"
                min="0"
                step="0.01"
                aria-label={`${title} amount ${index + 1}`}
                placeholder="Amount"
                value={row.amount}
                onChange={(event) =>
                  updateRow(index, "amount", event.target.value)
                }
                className={`${inputClass} text-right`}
              />
            </div>
            <button
              type="button"
              aria-label={`Remove ${title} line ${index + 1}`}
              onClick={() =>
                onChange(rows.filter((_, rowIndex) => rowIndex !== index))
              }
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-red-600 hover:bg-red-50"
            >
              <FiTrash2 size={16} />
            </button>
          </div>
        ))}
      </div>
      <FieldError message={error} />
    </div>
  );
};

const AmountTable = ({ title, rows, totals }) => (
  <div>
    <h3 className="mb-3 text-sm font-bold text-slate-900">{title}</h3>
    <div className="overflow-hidden rounded-xl border border-slate-200">
      {rows.length === 0 && (
        <p className="border-b border-slate-100 px-4 py-3 text-sm text-slate-500">
          None
        </p>
      )}
      {rows.map(([label, value], index) => (
        <div
          key={`${label}-${index}`}
          className="flex justify-between gap-4 border-b border-slate-100 px-4 py-3 text-sm"
        >
          <span className="min-w-0 break-words text-slate-700">{label}</span>
          <span className="shrink-0 font-semibold text-slate-900">{value}</span>
        </div>
      ))}
      {totals.map(([label, value]) => (
        <div
          key={label}
          className="flex justify-between gap-4 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-900"
        >
          <span>{label}</span>
          <span className="shrink-0">{value}</span>
        </div>
      ))}
    </div>
  </div>
);

// Used for confirmations and for success messages.
const MessageDialog = ({ dialog, onClose }) => (
  <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/40 p-4">
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payroll-dialog-title"
      className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl"
    >
      <div className="p-6">
        <div
          className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl ${
            dialog.success
              ? "bg-green-50 text-green-700"
              : "bg-amber-50 text-amber-700"
          }`}
        >
          {dialog.success ? (
            <FiCheckCircle size={22} />
          ) : (
            <FiAlertCircle size={22} />
          )}
        </div>
        <h2
          id="payroll-dialog-title"
          className="text-xl font-bold text-[#301E0F]"
        >
          {dialog.title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {dialog.message}
        </p>

        {dialog.rows && (
          <div className="mt-4 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
            {dialog.rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 text-sm">
                <span className="text-slate-600">{label}</span>
                <span className="text-right font-bold text-slate-900">
                  {value}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-200 px-6 py-4">
        {dialog.onAction && (
          <button type="button" onClick={onClose} className={secondaryButton}>
            {dialog.success ? "Close" : "Cancel"}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            onClose();
            dialog.onAction?.();
          }}
          className={primaryButton}
        >
          {dialog.actionLabel || "Done"}
        </button>
      </div>
    </div>
  </div>
);

/* =========================================================
   PAGE
   ========================================================= */

const HRPayroll = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const employeeParam = searchParams.get("employee");

  const [monthOptions] = useState(getMonthOptions);

  // The month is kept in the URL, so links can open a specific month.
  const monthParam = searchParams.get("month");
  const selectedMonth = monthOptions.some(
    (option) => option.value === monthParam
  )
    ? monthParam
    : monthOptions[0].value;

  // "search" is the typed text. The list changes only when it is submitted.
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);

  // Saved API responses, so going back to a section needs no new request.
  const [employeeLists, setEmployeeLists] = useState({});
  const [structures, setStructures] = useState({});
  const [payslips, setPayslips] = useState({});

  // Everything loaded or currently loading. Prevents duplicate requests.
  const requested = useRef(new Set());

  const [openStep, setOpenStep] = useState(null);

  // The form being edited, together with the record it belongs to.
  const [draft, setDraft] = useState(null);
  const [formErrors, setFormErrors] = useState({});

  // Employees whose structure was revised after a payslip draft may exist.
  const [revisedCodes, setRevisedCodes] = useState({});

  const [saving, setSaving] = useState(false);
  const saveInProgress = useRef(false);
  const [dialog, setDialog] = useState(null);
  const [apiError, setApiError] = useState(null);

  const monthLabel = monthOptions.find(
    (option) => option.value === selectedMonth
  ).label;

  /* =======================================================
     EMPLOYEES
     ======================================================= */

  const loadEmployees = useCallback(async (month) => {
    const key = `employees|${month}`;

    if (requested.current.has(key)) return;
    requested.current.add(key);

    try {
      setEmployeeLists((prev) => ({ ...prev, [month]: undefined }));

      const data = await fetchEmployees(month);

      setEmployeeLists((prev) => ({ ...prev, [month]: { data } }));
    } catch (error) {
      requested.current.delete(key);
      setEmployeeLists((prev) => ({
        ...prev,
        [month]: {
          error: getErrorText(error, "Unable to load employees."),
        },
      }));
    }
  }, []);

  useEffect(() => {
    loadEmployees(selectedMonth);
  }, [selectedMonth, loadEmployees]);

  const employeeList = employeeLists[selectedMonth];
  const employees = employeeList?.data?.employees || [];
  const summary = employeeList?.data?.summary;

  // Keep the employee on screen while another month is loading.
  const findEmployee = (list) =>
    list?.data?.employees.find(
      (item) => item.employee_id.toLowerCase() === employeeParam?.toLowerCase()
    );
  const employee = employeeParam
    ? findEmployee(employeeList) ||
      Object.values(employeeLists).map(findEmployee).find(Boolean)
    : null;
  const employeeCode = employee?.employee_id;

  // HR can view their own payroll, but only Super Admin can change it.
  const canManage = canManagePayroll(employeeCode);

  /* =======================================================
     SALARY STRUCTURE
     ======================================================= */

  const loadStructure = useCallback(async (code) => {
    const key = `structure|${code}`;

    if (requested.current.has(key)) return;
    requested.current.add(key);

    try {
      setStructures((prev) => ({ ...prev, [code]: undefined }));

      const { data } = await api.get(
        `/hr/dashboard/salary-structure/${encodeURIComponent(code)}`
      );

      setStructures((prev) => ({ ...prev, [code]: { data } }));
    } catch (error) {
      // No structure has been saved for this employee yet.
      if (error?.response?.status === 404) {
        setStructures((prev) => ({ ...prev, [code]: { data: null } }));
        return;
      }

      requested.current.delete(key);
      setStructures((prev) => ({
        ...prev,
        [code]: {
          error: getErrorText(error, "Unable to load the salary structure."),
        },
      }));
    }
  }, []);

  useEffect(() => {
    if (employeeCode) loadStructure(employeeCode);
  }, [employeeCode, loadStructure]);

  const structureEntry = structures[employeeCode];
  const structure = structureEntry?.data;

  /* =======================================================
     PAYSLIP
     The first request for a month creates the draft on the backend,
     so it is only sent when HR opens the Payslip step.
     ======================================================= */

  const payslipKey = getPayslipKey(employeeCode, selectedMonth);
  const payslipEntry = payslips[payslipKey];
  const payslip = payslipEntry?.data;
  const finalized = isPayslipFinalized(payslip);
  const canEdit = canManage && Boolean(payslip?.can_edit) && !finalized;

  const step =
    structure && openStep === employeeCode ? "payslip" : "structure";

  const loadPayslip = useCallback(async (code, month) => {
    const key = getPayslipKey(code, month);

    if (requested.current.has(key)) return;
    requested.current.add(key);

    try {
      setPayslips((prev) => ({ ...prev, [key]: undefined }));

      const { data } = await api.get(
        `/hr/dashboard/payslip/${encodeURIComponent(code)}`,
        { params: { month } }
      );

      setPayslips((prev) => ({ ...prev, [key]: { data } }));
    } catch (error) {
      const status = error?.response?.status;

      requested.current.delete(key);
      setPayslips((prev) => ({
        ...prev,
        [key]: {
          // A 4xx means the backend cannot issue this payslip yet.
          unavailable: status >= 400 && status < 500,
          error: getErrorText(error, "Unable to load the payslip."),
        },
      }));
    }
  }, []);

  useEffect(() => {
    if (step === "payslip") loadPayslip(employeeCode, selectedMonth);
  }, [step, employeeCode, selectedMonth, loadPayslip]);

  /* =======================================================
     FORM
     ======================================================= */

  const recordKey = step === "payslip" ? payslipKey : employeeCode;
  const activeDraft =
    draft?.type === step && draft.key === recordKey ? draft : null;
  const needsStructure = Boolean(structureEntry) && structure === null;
  const isEditing =
    step === "payslip"
      ? Boolean(activeDraft) && canEdit
      : canManage && (Boolean(activeDraft) || needsStructure);

  const getSavedForm = () =>
    step === "payslip"
      ? payslip && toPayslipForm(payslip)
      : toStructureForm(structure, selectedMonth);
  const form = activeDraft?.values || getSavedForm();
  const hasChanges =
    Boolean(activeDraft) && !isSame(activeDraft.values, getSavedForm());

  const updateForm = (changes) => {
    setDraft({
      type: step,
      key: recordKey,
      values: { ...form, ...changes },
    });
    setFormErrors((prev) => {
      const next = { ...prev };
      Object.keys(changes).forEach((field) => delete next[field]);
      return next;
    });
  };

  const closeForm = () => {
    setDraft(null);
    setFormErrors({});
  };

  // Ask before leaving a form with unsaved changes.
  const leaveForm = (action) => {
    if (!hasChanges) {
      closeForm();
      action?.();
      return;
    }

    setDialog({
      title: "Discard unsaved changes?",
      message: "The changes you made here have not been saved.",
      actionLabel: "Discard",
      onAction: () => {
        closeForm();
        action?.();
      },
    });
  };

  /* =======================================================
     NAVIGATION
     ======================================================= */

  const selectEmployee = (code) => {
    setOpenStep(null);
    setSearchParams({
      ...(code && { employee: code }),
      month: selectedMonth,
    });
  };

  /* =======================================================
     SAVE ACTIONS
     ======================================================= */

  const runSave = async (title, fallback, request) => {
    // Every payroll change goes through here.
    if (!canManagePayroll(employeeCode)) {
      setApiError({
        title,
        message: "You do not have permission to change this payroll record.",
      });
      return;
    }

    // The ref blocks a second click before the button re-renders.
    if (saveInProgress.current) return;

    saveInProgress.current = true;
    setSaving(true);

    try {
      await request();
    } catch (error) {
      // The shared API client handles expired sessions.
      if (error?.response?.status === 401) return;

      setApiError({ title, message: getErrorText(error, fallback) });
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  };

  const storePayslip = (data) =>
    setPayslips((prev) => ({ ...prev, [payslipKey]: { data } }));

  const saveStructure = () => {
    const errors = validateStructure(form);

    setFormErrors(errors);
    if (Object.keys(errors).length) return;

    runSave(
      "Unable to Save Salary Structure",
      "Unable to save the salary structure. Please try again.",
      async () => {
        const { data } = await api.put(
          `/hr/dashboard/salary-structure/${encodeURIComponent(employeeCode)}`,
          toStructureBody(form)
        );

        // The response is the saved structure.
        setStructures((prev) => ({ ...prev, [employeeCode]: { data } }));
        if (structure) {
          setRevisedCodes((prev) => ({ ...prev, [employeeCode]: true }));
        }

        // A payslip refused earlier may be available now.
        setPayslips((prev) =>
          Object.fromEntries(
            Object.entries(prev).filter(
              ([key, entry]) =>
                entry?.data || !key.startsWith(`${employeeCode}|`)
            )
          )
        );
        closeForm();
        setDialog({
          success: true,
          title: "Salary structure saved",
          message: `${employee.name}'s salary structure is effective from ${formatDate(
            data.effective_from
          )}.`,
          rows: [["Gross Salary", currency(data.gross_salary)]],
          actionLabel: "Continue to Payslip",
          onAction: () => setOpenStep(employeeCode),
        });
      }
    );
  };

  const savePayslip = () => {
    const errors = validatePayslip(form);

    setFormErrors(errors);
    if (Object.keys(errors).length) return;

    runSave(
      "Unable to Update Payslip",
      "Unable to update the payslip. Please try again.",
      async () => {
        const { data } = await api.put(
          `/hr/dashboard/payslip/${encodeURIComponent(employeeCode)}`,
          toPayslipBody(form, payslip),
          { params: { month: selectedMonth } }
        );

        storePayslip(data);
        closeForm();
        setDialog({
          success: true,
          title: "Payslip updated",
          message: `${data.employee_name}'s payslip for ${data.month_label} has been updated.`,
          rows: [["Net Pay", currency(data.net_pay)]],
        });
      }
    );
  };

  const recalculatePayslip = () =>
    setDialog({
      title: "Recalculate this payslip?",
      message: payslip.edited
        ? "The draft will be calculated again from the latest salary structure and timesheet. The manual changes made to this payslip will be lost."
        : "The draft will be calculated again from the latest salary structure and timesheet.",
      actionLabel: "Recalculate",
      onAction: () =>
        runSave(
          "Unable to Recalculate Payslip",
          "Unable to recalculate the payslip. Please try again.",
          async () => {
            const { data } = await api.get(
              `/hr/dashboard/payslip/${encodeURIComponent(employeeCode)}`,
              { params: { month: selectedMonth, refresh: true } }
            );

            storePayslip(data);
            setRevisedCodes((prev) => ({ ...prev, [employeeCode]: false }));
          }
        ),
    });

  const finalizePayslip = () =>
    setDialog({
      title: "Finalize this payslip?",
      message: `After finalizing, ${payslip.employee_name}'s payslip for ${payslip.month_label} is locked and can no longer be edited.`,
      rows: [
        ["Gross Salary", currency(payslip.gross_salary)],
        ["Total Deductions", currency(payslip.total_deductions)],
        ["Net Pay", currency(payslip.net_pay)],
      ],
      actionLabel: "Finalize Payslip",
      onAction: () =>
        runSave(
          "Unable to Finalize Payslip",
          "Unable to finalize the payslip. Please try again.",
          async () => {
            const { data } = await api.post(
              `/hr/dashboard/payslip/${encodeURIComponent(employeeCode)}/finalize`,
              null,
              { params: { month: selectedMonth } }
            );

            storePayslip(data);
            setDialog({
              success: true,
              title: "Payslip finalized",
              message: `${data.employee_name}'s payslip for ${data.month_label} is locked and ready to download.`,
            });
          }
        ),
    });

  /* =======================================================
     EMPLOYEE LIST
     ======================================================= */

  const renderEmployeeList = () => {
    const query = appliedSearch.toLowerCase();
    const matches = employees.filter((item) =>
      `${item.name} ${item.employee_id}`.toLowerCase().includes(query)
    );
    const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const firstIndex = (currentPage - 1) * PAGE_SIZE;
    const cellClass = "px-4 py-3.5 text-left sm:px-5";

    return (
      <>
        <section className="mb-6 grid gap-3 sm:grid-cols-3 sm:gap-4">
          <SummaryCard
            icon={<FiUsers size={17} />}
            label="Employees"
            value={summary?.total_employees.count ?? "–"}
            description={monthLabel}
          />
          <SummaryCard
            icon={<FiUserCheck size={17} />}
            label="Manager Finalized"
            value={summary?.finalized_timesheets.finalized ?? "–"}
            description="Ready for payslip"
          />
          <SummaryCard
            icon={<FiClock size={17} />}
            label="Waiting for Manager"
            value={summary?.pending_finalization.count ?? "–"}
            description="Timesheet not finalized"
          />
        </section>

        <section className={`${cardClass} overflow-hidden`}>
          <div className="flex flex-col gap-4 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <h2 className="text-lg font-bold text-[#301E0F]">
                Select an Employee
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Choose an employee to set up the salary and prepare the payslip.
              </p>
            </div>
            <SearchBox
              value={search}
              appliedValue={appliedSearch}
              placeholder="Search employees..."
              onChange={setSearch}
              onSearch={(text) => {
                setAppliedSearch(text);
                setPage(1);
              }}
              className="w-full sm:w-72"
            />
          </div>

          {employeeList?.error ? (
            <div className="p-5">
              <Notice
                icon={<FiAlertCircle size={18} />}
                title="Employees could not be loaded"
                action={
                  <button
                    type="button"
                    onClick={() => loadEmployees(selectedMonth)}
                    className={secondaryButton}
                  >
                    <FiRefreshCw size={14} /> Try Again
                  </button>
                }
              >
                {employeeList.error}
              </Notice>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className={cellClass}>Employee</th>
                    <th className={`${cellClass} hidden md:table-cell`}>
                      Department
                    </th>
                    <th className={`${cellClass} hidden lg:table-cell`}>
                      Designation
                    </th>
                    <th className={`${cellClass} hidden sm:table-cell`}>
                      Timesheet
                    </th>
                    <th className={`${cellClass} text-right`}>Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matches
                    .slice(firstIndex, firstIndex + PAGE_SIZE)
                    .map((item) => (
                      <tr key={item.employee_id} className="hover:bg-[#F8F6F2]">
                        <td className={cellClass}>
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-green-50 text-xs font-bold text-green-800">
                              {getInitials(item.name)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900">
                                {item.name}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-600">
                                {item.employee_id}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className={`${cellClass} hidden text-slate-700 md:table-cell`}>
                          {item.department || "-"}
                        </td>
                        <td className={`${cellClass} hidden text-slate-700 lg:table-cell`}>
                          {item.designation || "-"}
                        </td>
                        <td className={`${cellClass} hidden sm:table-cell`}>
                          <StatusBadge done={item.is_finalized}>
                            {item.is_finalized
                              ? "Finalized"
                              : "Waiting for Manager"}
                          </StatusBadge>
                        </td>
                        <td className={`${cellClass} text-right`}>
                          <button
                            type="button"
                            aria-label={`Select ${item.name}`}
                            onClick={() => selectEmployee(item.employee_id)}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-green-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-green-700"
                          >
                            Select <FiArrowRight size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  {matches.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-14 text-center">
                        <FiUsers className="mx-auto text-slate-400" size={28} />
                        <p className="mt-3 font-semibold text-slate-700">
                          No employees found
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600 sm:px-5">
              <span>
                Page {currentPage} of {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setPage(currentPage - 1)}
                  className={secondaryButton}
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => setPage(currentPage + 1)}
                  className={secondaryButton}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </>
    );
  };

  /* =======================================================
     STEPS
     ======================================================= */

  const renderSteps = () => {
    const steps = [
      { label: "Employee", done: true },
      {
        label: "Salary Structure",
        done: Boolean(structure),
        active: step === "structure",
        onClick: () => leaveForm(() => setOpenStep(null)),
      },
      {
        label: "Payslip",
        done: finalized,
        active: step === "payslip" && !finalized,
        disabled: !structure,
        onClick: () => leaveForm(() => setOpenStep(employeeCode)),
      },
      {
        label: "Finalized",
        done: finalized,
        active: step === "payslip" && finalized,
      },
    ];

    return (
      <ol className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map((item, index) => {
          const className = `flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold ${
            item.active
              ? "border-green-700 bg-green-50 text-green-900"
              : "border-slate-200 bg-white text-slate-700"
          }`;
          const content = (
            <>
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  item.done
                    ? "bg-green-700 text-white"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {item.done ? <FiCheck size={13} /> : index + 1}
              </span>
              {item.label}
            </>
          );

          return (
            <li key={item.label}>
              {item.onClick ? (
                <button
                  type="button"
                  disabled={item.disabled}
                  aria-current={item.active ? "step" : undefined}
                  onClick={item.active ? undefined : item.onClick}
                  className={`${className} cursor-pointer hover:border-green-700 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-slate-200`}
                >
                  {content}
                </button>
              ) : (
                <div className={className}>{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    );
  };

  /* =======================================================
     SALARY STRUCTURE STEP
     ======================================================= */

  const renderStructureForm = () => {
    const amountField = (name, label, hint) => (
      <FormField
        label={label}
        hint={hint}
        type="number"
        min="0"
        step="0.01"
        value={form[name]}
        error={formErrors[name]}
        onChange={(event) => updateForm({ [name]: event.target.value })}
      />
    );

    return (
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          saveStructure();
        }}
      >
        <div className="space-y-6 p-5 sm:p-6">
          {needsStructure && (
            <Notice
              icon={<FiInfo size={18} />}
              title="No salary structure saved yet"
            >
              Enter the salary details below. A payslip can be prepared after
              this is saved.
            </Notice>
          )}

          <div>
            <h3 className="mb-3 text-sm font-bold text-slate-900">
              Monthly Earnings
            </h3>
            <div className="grid gap-4 sm:grid-cols-3">
              {amountField("basic", "Basic Salary (₹) *")}
              {amountField("hra", "HRA (₹)")}
              {amountField("allowances", "Allowances (₹)")}
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-bold text-slate-900">
              Monthly Deductions
            </h3>
            <div className="grid gap-4 sm:grid-cols-3">
              {amountField("pf_percent", "PF (%)")}
              {amountField("professional_tax", "Professional Tax (₹)")}
            </div>
          </div>

          <LinesEditor
            title="Other Deductions"
            addLabel="Add Deduction"
            rows={form.other_deductions}
            error={formErrors.other_deductions}
            onChange={(rows) => updateForm({ other_deductions: rows })}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              label="Effective From *"
              type="date"
              value={form.effective_from}
              error={formErrors.effective_from}
              onChange={(event) =>
                updateForm({ effective_from: event.target.value })
              }
            />
          </div>
          {structure && (
            <p className="flex gap-2 text-sm text-slate-600">
              <FiInfo size={16} className="mt-0.5 shrink-0" />
              For a salary revision, choose a later Effective From date. Earlier
              months keep the old salary.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-4 sm:px-6">
          {structure && (
            <button
              type="button"
              onClick={() => leaveForm()}
              className={secondaryButton}
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving || (Boolean(structure) && !hasChanges)}
            className={primaryButton}
          >
            <FiCheck size={15} /> Save Salary Structure
          </button>
        </div>
      </form>
    );
  };

  const renderStructure = () => {
    if (!structureEntry) return <Skeleton />;

    if (structureEntry.error) {
      return (
        <Notice
          icon={<FiAlertCircle size={18} />}
          title="Salary structure could not be loaded"
          action={
            <button
              type="button"
              onClick={() => loadStructure(employeeCode)}
              className={secondaryButton}
            >
              <FiRefreshCw size={14} /> Try Again
            </button>
          }
        >
          {structureEntry.error}
        </Notice>
      );
    }

    if (!structure && !canManage) {
      return (
        <Notice
          icon={<FiInfo size={18} />}
          title="Salary structure is not available"
        >
          No salary structure has been saved for {employee.name} yet.
        </Notice>
      );
    }

    return (
      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-[#301E0F]">
              Salary Structure
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {structure
                ? `Effective from ${formatDate(structure.effective_from)}`
                : `For ${employee.name} only`}
            </p>
          </div>
          {!isEditing && canManage && (
            <button
              type="button"
              onClick={() => updateForm({})}
              className={secondaryButton}
            >
              <FiEdit2 size={14} /> Edit Structure
            </button>
          )}
        </div>

        {isEditing ? (
          renderStructureForm()
        ) : (
          <>
            <div className="grid gap-6 p-5 sm:p-6 md:grid-cols-2">
              <AmountTable
                title="Monthly Earnings"
                rows={[
                  ["Basic Salary", currency(structure.basic)],
                  ["HRA", currency(structure.hra)],
                  ["Allowances", currency(structure.allowances)],
                ]}
                totals={[["Gross Salary", currency(structure.gross_salary)]]}
              />
              <AmountTable
                title="Monthly Deductions"
                rows={[
                  ["PF", `${structure.pf_percent}%`],
                  ["Professional Tax", currency(structure.professional_tax)],
                  ...structure.other_deductions.map((item) => [
                    item.name,
                    currency(item.amount),
                  ]),
                ]}
                totals={[]}
              />
            </div>
            <div className="flex justify-end border-t border-slate-200 px-5 py-4 sm:px-6">
              <button
                type="button"
                onClick={() => setOpenStep(employeeCode)}
                className={primaryButton}
              >
                Continue to Payslip <FiArrowRight size={15} />
              </button>
            </div>
          </>
        )}
      </section>
    );
  };

  /* =======================================================
     PAYSLIP STEP
     ======================================================= */

  const renderPayslipForm = () => (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        savePayslip();
      }}
    >
      <div className="space-y-6 p-5 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-2">
          <LinesEditor
            title="Earnings"
            addLabel="Add Earning"
            rows={form.earnings}
            error={formErrors.earnings}
            onChange={(rows) => updateForm({ earnings: rows })}
          />
          <LinesEditor
            title="Deductions"
            addLabel="Add Deduction"
            rows={form.deductions}
            error={formErrors.deductions}
            onChange={(rows) => updateForm({ deductions: rows })}
          />
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold text-slate-800">
            Remarks
          </span>
          <textarea
            rows={3}
            value={form.remarks}
            onChange={(event) => updateForm({ remarks: event.target.value })}
            className={inputClass}
          />
        </label>
        <p className="flex gap-2 text-sm text-slate-600">
          <FiInfo size={16} className="mt-0.5 shrink-0" />
          Gross salary, total deductions and net pay are updated after saving.
        </p>
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-4 sm:px-6">
        <button
          type="button"
          onClick={() => leaveForm()}
          className={secondaryButton}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || !hasChanges}
          className={primaryButton}
        >
          <FiCheck size={15} /> Save Changes
        </button>
      </div>
    </form>
  );

  const renderPayslipDetails = () => {
    const { attendance, loss_of_pay: lossOfPay } = payslip;
    const toRows = (lines) =>
      lines.map((line) => [line.label, currency(line.amount)]);
    const lossDates = [
      ["Missing timesheets", lossOfPay?.missing_timesheet_dates],
      ["Unpaid leave", lossOfPay?.unpaid_leave_dates],
    ].filter(([, dates]) => dates?.length);

    return (
      <div className="space-y-6 p-5 sm:p-6">
        {revisedCodes[employeeCode] && canEdit && (
          <Notice
            icon={<FiInfo size={18} />}
            title="The salary structure was changed"
            action={
              <button
                type="button"
                onClick={recalculatePayslip}
                className={secondaryButton}
              >
                <FiRefreshCw size={14} /> Recalculate
              </button>
            }
          >
            If this draft was created before the change, recalculate it to use
            the new salary.
          </Notice>
        )}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <InfoItem label="Employee" value={payslip.employee_name} />
          <InfoItem label="Employee ID" value={payslip.employee_id} />
          <InfoItem label="Department" value={employee.department || "-"} />
          <InfoItem label="Designation" value={payslip.designation || "-"} />
          <InfoItem
            label="Joining Date"
            value={formatDate(payslip.joining_date)}
          />
          <InfoItem label="Pay Period" value={payslip.month_label} />
        </div>

        <div className="grid grid-cols-2 gap-3 border-y border-slate-200 py-5 sm:grid-cols-4 lg:grid-cols-7">
          {[
            ["Working Days", attendance.working_days],
            ["Present", attendance.present_days],
            ["Paid Leave", attendance.paid_leave_days],
            ["Unpaid Leave", attendance.unpaid_leave_days],
            ["Missing Days", attendance.missing_timesheet_days],
            ["LOP Days", attendance.lop_days],
            ["Paid Days", attendance.paid_days],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-600">{label}</p>
              <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <AmountTable
            title="Earnings"
            rows={toRows(payslip.earnings)}
            totals={[
              ["Fixed Gross", currency(payslip.fixed_gross)],
              ["Gross Salary", currency(payslip.gross_salary)],
            ]}
          />
          <AmountTable
            title="Deductions"
            rows={toRows(payslip.deductions)}
            totals={[
              ["Total Deductions", currency(payslip.total_deductions)],
            ]}
          />
        </div>

        {lossOfPay && (
          <Notice
            icon={<FiInfo size={18} />}
            title={`Loss of Pay: ${lossOfPay.days} ${
              lossOfPay.days === 1 ? "day" : "days"
            } (${currency(lossOfPay.amount)})`}
          >
            {lossDates.map(([label, dates]) => (
              <p key={label}>
                {label}: {dates.map(formatDate).join(", ")}
              </p>
            ))}
          </Notice>
        )}

        <div className="flex items-center justify-between rounded-xl bg-[#301E0F] p-5 text-white">
          <div>
            <p className="text-sm text-white/80">Net Pay</p>
            <p className="mt-1 text-2xl font-bold sm:text-3xl">
              {currency(payslip.net_pay)}
            </p>
          </div>
          <FiDollarSign size={28} />
        </div>

        {(payslip.remarks || payslip.notes?.length > 0) && (
          <Notice
            tone="slate"
            icon={<FiFileText size={18} />}
            title="Notes and Remarks"
          >
            {(payslip.notes || []).map((note) => (
              <p key={note}>{note}</p>
            ))}
            {payslip.remarks && (
              <p className="whitespace-pre-wrap">{payslip.remarks}</p>
            )}
          </Notice>
        )}

        {finalized && (
          <Notice
            tone="green"
            icon={<FiLock size={18} />}
            title="This payslip is finalized"
          >
            {payslip.finalized_by && `Finalized by ${payslip.finalized_by}`}
            {payslip.finalized_by && payslip.finalized_at && " on "}
            {payslip.finalized_at && formatDate(payslip.finalized_at)}
          </Notice>
        )}
      </div>
    );
  };

  const renderPayslip = () => {
    if (!payslipEntry) return <Skeleton rows={7} />;

    if (payslipEntry.error) {
      return (
        <Notice
          icon={
            payslipEntry.unavailable ? (
              <FiClock size={18} />
            ) : (
              <FiAlertCircle size={18} />
            )
          }
          title={
            payslipEntry.unavailable
              ? `Payslip for ${monthLabel} is not available`
              : "Payslip could not be loaded"
          }
          action={
            <button
              type="button"
              onClick={() => loadPayslip(employeeCode, selectedMonth)}
              className={secondaryButton}
            >
              <FiRefreshCw size={14} /> Check Again
            </button>
          }
        >
          <p>{payslipEntry.error}</p>
          {payslipEntry.unavailable && (
            <p>
              A payslip is created only after the manager finalizes the
              timesheet for that month.
            </p>
          )}
        </Notice>
      );
    }

    return (
      <section className={cardClass}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold text-[#301E0F]">
                Payslip - {payslip.month_label}
              </h2>
              <StatusBadge done={finalized}>
                {finalized ? "Finalized" : "Draft"}
              </StatusBadge>
            </div>
            {payslip.edited && (
              <p className="mt-1 text-sm text-slate-600">
                Edited{payslip.edited_by ? ` by ${payslip.edited_by}` : ""}
              </p>
            )}
          </div>

          {!isEditing && canEdit && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={recalculatePayslip}
                className={secondaryButton}
              >
                <FiRefreshCw size={14} /> Recalculate
              </button>
              <button
                type="button"
                onClick={() => updateForm({})}
                className={secondaryButton}
              >
                <FiEdit2 size={14} /> Edit Payslip
              </button>
            </div>
          )}
        </div>

        {isEditing ? renderPayslipForm() : renderPayslipDetails()}

        {!isEditing && (finalized || canEdit) && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-4 sm:px-6">
            <p className="text-sm text-slate-600">
              {finalized
                ? "The PDF is created from this finalized payslip."
                : "Review the details, then finalize to download the PDF."}
            </p>
            {finalized ? (
              <PayslipPDF
                payslip={payslip}
                department={employee.department}
                label="Download Payslip"
                className={primaryButton}
                onDownloaded={() =>
                  setDialog({
                    success: true,
                    title: "Payslip downloaded",
                    message: `${payslip.employee_name}'s payslip for ${payslip.month_label} has been saved as a PDF.`,
                  })
                }
                onError={() =>
                  setApiError({
                    title: "Unable to Download Payslip",
                    message: "The PDF could not be created. Please try again.",
                  })
                }
              />
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={finalizePayslip}
                className={primaryButton}
              >
                <FiLock size={15} /> Finalize Payslip
              </button>
            )}
          </div>
        )}
      </section>
    );
  };

  /* =======================================================
     EMPLOYEE WORKSPACE
     ======================================================= */

  const renderWorkspace = () => (
    <>
      <button
        type="button"
        onClick={() => leaveForm(() => selectEmployee(null))}
        className="mb-4 inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-green-800 hover:underline"
      >
        <FiArrowLeft size={15} /> All Employees
      </button>

      {employee ? (
        <>
          <section className={`${cardClass} mb-5 flex flex-wrap items-center gap-4 p-5`}>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-green-50 font-bold text-green-800">
              {getInitials(employee.name)}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-slate-900">
                {employee.name}
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                {[
                  employee.employee_id,
                  employee.designation,
                  employee.department,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            {findEmployee(employeeList) && (
              <StatusBadge done={employee.is_finalized}>
                {employee.is_finalized
                  ? `${monthLabel} timesheet finalized`
                  : `${monthLabel} timesheet waiting for manager`}
              </StatusBadge>
            )}
          </section>

          {renderSteps()}
          {step === "payslip" ? renderPayslip() : renderStructure()}
        </>
      ) : (
        <Notice
          icon={<FiAlertCircle size={18} />}
          title={
            employeeList?.error
              ? "Employees could not be loaded"
              : "Employee not found"
          }
          action={
            employeeList?.error && (
              <button
                type="button"
                onClick={() => loadEmployees(selectedMonth)}
                className={secondaryButton}
              >
                <FiRefreshCw size={14} /> Try Again
              </button>
            )
          }
        >
          {employeeList?.error ||
            `No employee with ID ${employeeParam} is listed for ${monthLabel}.`}
        </Notice>
      )}
    </>
  );

  /* =======================================================
     RENDER
     ======================================================= */

  const loading =
    !employeeList ||
    (Boolean(employee) &&
      (!structureEntry || (step === "payslip" && !payslipEntry)));

  const renderContent = () => {
    if (employeeParam && (employee || employeeList)) return renderWorkspace();
    if (!employeeList) return <Skeleton rows={8} />;

    return renderEmployeeList();
  };

  return (
    <div className="hr-payroll min-h-screen bg-white text-[#17251B]">
      {(loading || saving) && (
        <div
          role="status"
          className="fixed inset-0 z-9999 flex items-center justify-center bg-black/40"
        >
          <div className="flex flex-col items-center gap-3 p-6">
            <FiLoader className="animate-spin text-4xl text-green-800" />
            <p className="font-medium text-gray-800">Please wait...</p>
          </div>
        </div>
      )}

      {apiError && (
        <ApiErrorModal
          title={apiError.title}
          message={apiError.message}
          onClose={() => setApiError(null)}
        />
      )}

      {dialog && (
        <MessageDialog dialog={dialog} onClose={() => setDialog(null)} />
      )}

      <header className="border-b border-slate-200 bg-white px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-800">
              <FiDollarSign size={21} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#301E0F] sm:text-2xl">
                Payroll
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Set the salary structure, review the payslip and finalize it.
              </p>
            </div>
          </div>
          <div className="w-full sm:w-56">
            <Dropdown
              label="Payroll month"
              icon={<FiCalendar size={15} className="shrink-0" />}
              value={selectedMonth}
              options={monthOptions}
              onChange={(month) =>
                leaveForm(() => {
                  setSearchParams(
                    {
                      ...(employeeParam && { employee: employeeParam }),
                      month,
                    },
                    { replace: true }
                  );
                  setPage(1);
                })
              }
              className="h-11 rounded-xl border-slate-300 text-sm"
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
        {renderContent()}
      </main>
    </div>
  );
};

export default HRPayroll;
