import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FiActivity,
  FiAlertCircle,
  FiBarChart2,
  FiBriefcase,
  FiCalendar,
  FiCheckCircle,
  FiChevronRight,
  FiClock,
  FiDownload,
  FiEdit3,
  FiEye,
  FiFileText,
  FiLayers,
  FiLoader,
  FiPaperclip,
  FiPlus,
  FiShield,
  FiTrash2,
  FiTrendingUp,
  FiUsers,
  FiX,
  FiXCircle,
  FiDollarSign,
  FiClipboard,
} from "react-icons/fi";

import api from "../api/axios";
import SearchBox from "../container/SearchBox";
import ApiErrorModal from "../container/ApiErrorModal";
import { getUserRole } from "../services/authSession";
import { getApiErrorMessage } from "../utils/apiErrorHandler";
import { Dropdown } from "./HRDashboardPage";

// The roles that can open HR Reports from the sidebar.
const HOLIDAY_ROLES = ["hr", "super admin"];

const CURRENT_YEAR = new Date().getFullYear();

const HOLIDAY_YEARS = Array.from({ length: 6 }, (_, index) =>
  String(CURRENT_YEAR + 2 - index)
);

const EMPTY_HOLIDAY_FORM = { name: "", date: "" };

const getDayName = (dateValue) => {
  if (!dateValue) return "";
  return new Date(`${dateValue}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
  });
};

const formatDisplayDate = (dateValue) => {
  if (!dateValue) return "";
  return new Date(`${dateValue}T00:00:00`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const mapHoliday = (row) => {
  const date = row.holiday_date || row.date;
  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");

  return {
    id: row.holiday_id ?? row.id,
    date,
    displayDate: formatDisplayDate(date),
    name: row.description?.trim() || "Public Holiday",
    day: getDayName(date),
    type: "Public Holiday",
    status: date < today ? "Completed" : "Upcoming",
  };
};

// The backend explains rejected requests, for example missing permission.
const getHolidayError = (error, fallback) => {
  const status = error?.response?.status;
  const detail = error?.response?.data?.detail;

  if (status >= 400 && status < 500 && status !== 401) {
    if (typeof detail === "string" && detail) return detail;
    if (status === 403) return "You do not have permission to manage holidays.";
  }

  return getApiErrorMessage(error, fallback);
};

// Types offered in the forms. Types returned by the API are added to these.
const DOCUMENT_TYPES = ["Policy", "Compliance", "Payroll", "Finance", "Other"];
const FORM_TYPES = [
  "Recruitment",
  "Offer Letters",
  "Onboarding",
  "Employee Lifecycle",
  "Payroll",
  "Employee Relations",
  "Exit",
];

// Documents and forms accept the same files.
const UPLOAD_EXTENSIONS = ["pdf", "doc", "docx"];
const UPLOAD_ACCEPT =
  ".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const LIBRARY_URLS = {
  documents: "/hr/dashboard/documents",
  forms: "/hr/dashboard/forms",
};

const SECTION_LIBRARIES = {
  "Policies & Documents": "documents",
  "HR Forms": "forms",
};

const EMPTY_DOCUMENT_FORM = {
  title: "",
  category: DOCUMENT_TYPES[0],
  description: "",
  version: "1.0",
};

const EMPTY_TEMPLATE_FORM = {
  title: "",
  category: FORM_TYPES[0],
  description: "",
  file: null,
};

const MONTH_OPTION_COUNT = 12;

// Current month first, followed by the previous months.
const getMonthOptions = () => {
  const now = new Date();

  return Array.from({ length: MONTH_OPTION_COUNT }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);

    return {
      value: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
      label: date.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
    };
  });
};

const formatTimestamp = (value) => {
  const date = value ? new Date(value) : null;

  return !date || Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const formatFileSize = (bytes) => {
  if (!bytes) return "";

  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(2)} MB`;
};

// Documents use "title" and forms use "template_name" for the same thing.
const mapLibraryItem = (row) => ({
  id: row.id,
  title: row.title ?? row.template_name,
  category: row.type,
  description: row.description || "",
  version: row.version,
  updated: formatTimestamp(row.updated_at || row.created_at),
  type: row.file_ext.replace(".", "").toUpperCase(),
  fileName: row.file_name,
  fileSize: formatFileSize(row.size_bytes),
});

const isSameType = (a, b) => a.toLowerCase() === b.toLowerCase();

const mergeTypes = (...lists) =>
  lists
    .flat()
    .filter(
      (type, index, all) =>
        type &&
        all.findIndex((other) => other && isSameType(other, type)) === index
    );

const filterLibrary = (items, category, searchText) =>
  items.filter(
    (item) =>
      (category === "All" || isSameType(item.category, category)) &&
      [item.title, item.description, item.category, item.fileName].some(
        (value) => value.toLowerCase().includes(searchText)
      )
  );

const getFileError = (file, extensions) => {
  const extension = file.name.split(".").pop().toLowerCase();

  if (!extensions.includes(extension)) {
    return `Please select a ${extensions.join(", ").toUpperCase()} file.`;
  }

  return file.size > MAX_FILE_BYTES
    ? "Please select a file of 10 MB or smaller."
    : "";
};

// The backend explains rejected requests, for example an unsupported file.
const getReportError = (error, fallback) => {
  const status = error?.response?.status;
  const detail = error?.response?.data?.detail;

  if (status >= 400 && status < 500 && status !== 401) {
    if (typeof detail === "string" && detail) return detail;

    if (Array.isArray(detail)) {
      const messages = detail.map((item) => item?.msg).filter(Boolean);
      if (messages.length) return messages.join(". ");
    }

    if (status === 403) return "You do not have permission to do this.";
  }

  return getApiErrorMessage(error, fallback);
};

// The tabs whose content can be searched.
const SEARCH_SECTIONS = ["Policies & Documents", "HR Forms"];

const STAGGER_MS = 45;
const MAX_STAGGERED_CARDS = 8;

const actionClass =
  "relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-[10px] outline-none transition duration-200 ease-out focus-visible:ring-2 focus-visible:ring-offset-2 motion-safe:active:scale-[0.92] disabled:cursor-not-allowed disabled:opacity-50";

const ACTION_STYLES = {
  green:
    "bg-[#016630]/[0.07] text-[#016630] hover:bg-[#016630] hover:text-white focus-visible:ring-[#016630]/50",
  brown:
    "bg-[#F8F6F2] text-[#6B2D1A] hover:bg-[#EADBC8]/70 focus-visible:ring-[#6B2D1A]/40",
  danger:
    "text-[#6B2D1A] ring-1 ring-inset ring-[#6B2D1A]/20 hover:bg-[#6B2D1A] hover:text-white focus-visible:ring-[#6B2D1A]/50",
};

// Icon-only button. The tooltip names it on hover and keyboard focus.
const ActionButton = ({ label, title, tone, icon, disabled, onClick }) => (
  <span className="group/action relative flex">
    <button
      type="button"
      aria-label={`${label} ${title}`}
      disabled={disabled}
      onClick={onClick}
      className={`${actionClass} ${ACTION_STYLES[tone]}`}
    >
      <span className="flex transition duration-200 ease-out motion-safe:group-hover/action:scale-110">
        {icon}
      </span>
    </button>
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-lg bg-[#301E0F] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg transition duration-200 ease-out group-hover/action:translate-y-0 group-hover/action:opacity-100 group-hover/action:delay-150 group-has-[:focus-visible]/action:translate-y-0 group-has-[:focus-visible]/action:opacity-100"
    >
      {label}
    </span>
  </span>
);

/*
  Card shared by the HR documents and HR forms lists.
  "details" is a list of [label, value] pairs.
*/
const LibraryCard = ({
  item,
  icon,
  details,
  index,
  busy,
  onView,
  onDownload,
  onEdit,
  onRemove,
}) => (
  <article
    className="motion-safe:animate-card-in motion-reduce:transition-none group relative flex h-full min-w-0 flex-col rounded-[22px] border border-slate-200/80 bg-white p-[18px] shadow-[0_1px_2px_rgba(48,30,15,0.04),0_6px_20px_-8px_rgba(48,30,15,0.08)] transition duration-300 ease-out motion-safe:hover:-translate-y-1 hover:border-[#016630]/25 hover:shadow-[0_2px_4px_rgba(48,30,15,0.04),0_20px_40px_-16px_rgba(48,30,15,0.2)]"
    style={{
      animationDelay: `${Math.min(index, MAX_STAGGERED_CARDS) * STAGGER_MS}ms`,
    }}
  >
    <header className="flex items-start gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-gradient-to-br from-[#F8F6F2] to-[#EADBC8]/70 text-[#6B2D1A] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] ring-1 ring-[#EADBC8]/70 transition duration-300 ease-out motion-safe:group-hover:scale-105">
        {icon}
      </div>

      <h3
        title={item.title}
        className="flex min-h-11 min-w-0 flex-1 items-center"
      >
        <span className="line-clamp-2 break-words text-[15px] font-semibold leading-snug tracking-[-0.015em] text-slate-900">
          {item.title}
        </span>
      </h3>

      <span className="shrink-0 rounded-full bg-[#016630]/[0.07] px-2 py-1 text-[10px] font-bold leading-none tracking-[0.08em] text-[#016630] ring-1 ring-inset ring-[#016630]/15">
        {item.type}
      </span>
    </header>

    <p
      title={item.description}
      className="mt-3 line-clamp-2 break-words text-[13px] leading-[1.6] text-slate-500"
    >
      {item.description}
    </p>

    <div className="mt-auto pt-3.5">
      <div className="flex items-center gap-2 rounded-xl border border-[#EADBC8]/60 bg-[#F8F6F2]/70 px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-sm">
        <FiPaperclip size={13} className="shrink-0 text-[#6B2D1A]" />
        <span
          title={item.fileName}
          className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700"
        >
          {item.fileName}
        </span>
        <span className="shrink-0 text-[11px] text-slate-400">
          {[item.type, item.fileSize].filter(Boolean).join(" · ")}
        </span>
      </div>
    </div>

    <footer className="mt-3.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
      <dl className="min-w-0 flex-1 basis-32 space-y-0.5">
        {details.map(([label, value]) => (
          <div key={label} className="flex min-w-0 items-baseline gap-1.5">
            <dt className="shrink-0 text-[11px] text-slate-400">{label}</dt>
            <dd
              title={value}
              className="truncate text-xs font-semibold text-slate-700"
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div role="group" aria-label="File actions" className="flex gap-1.5">
        <ActionButton
          label="View"
          title={item.title}
          tone="green"
          icon={<FiEye size={15} strokeWidth={1.9} />}
          disabled={busy}
          onClick={onView}
        />
        <ActionButton
          label="Download"
          title={item.title}
          tone="green"
          icon={<FiDownload size={15} strokeWidth={1.9} />}
          disabled={busy}
          onClick={onDownload}
        />
        <ActionButton
          label="Edit"
          title={item.title}
          tone="brown"
          icon={<FiEdit3 size={15} strokeWidth={1.9} />}
          onClick={onEdit}
        />
        <ActionButton
          label="Remove"
          title={item.title}
          tone="danger"
          icon={<FiTrash2 size={15} strokeWidth={1.9} />}
          onClick={onRemove}
        />
      </div>
    </footer>
  </article>
);

const ModalShell = ({
  title,
  description = "Save the resource to the HR library.",
  children,
  onClose,
}) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
    <button
      type="button"
      aria-label="Close modal"
      onClick={onClose}
      className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
    />

    <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
      <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
        <div>
          <h3 className="font-bold text-lg text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500 mt-1">
            {description}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-9 h-9 rounded-xl bg-[#F8F6F2] text-slate-500 flex items-center justify-center hover:text-[#6B2D1A]"
        >
          <FiX size={18} />
        </button>
      </div>

      {children}
    </div>
  </div>
);

const HRReports = () => {
  const [activeSection, setActiveSection] = useState("Analytics");
  const [monthOptions] = useState(getMonthOptions);
  const [selectedMonth, setSelectedMonth] = useState(monthOptions[0].value);

  // Analytics already loaded: { [month]: { data } or { error } }
  const [analyticsByMonth, setAnalyticsByMonth] = useState({});
  // "search" is the typed text. The list changes only when it is submitted.
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [documentCategory, setDocumentCategory] = useState("All");
  const [formCategory, setFormCategory] = useState("All");

  // Documents and forms already loaded: { items, types } or { error }
  const [libraries, setLibraries] = useState({});
  const requestedLibraries = useRef(new Set());
  const [libraryBusy, setLibraryBusy] = useState(false);
  const libraryLock = useRef(false);
  const [itemToRemove, setItemToRemove] = useState(null);
  const [libraryError, setLibraryError] = useState(null);
  const [librarySuccess, setLibrarySuccess] = useState("");

  // Holidays already loaded: { [year]: { items } or { error } }
  const [holidaysByYear, setHolidaysByYear] = useState({});
  const [holidayYear, setHolidayYear] = useState(String(CURRENT_YEAR));
  const [holidayBusy, setHolidayBusy] = useState(false);
  const [holidayToRemove, setHolidayToRemove] = useState(null);
  const [holidayError, setHolidayError] = useState(null);
  const [holidaySuccess, setHolidaySuccess] = useState("");
  const requestedYears = useRef(new Set());
  const holidayLock = useRef(false);

  const [modal, setModal] = useState(null);
  const [editingItem, setEditingItem] = useState(null);

  const closeModal = () => {
    setModal(null);
    setEditingItem(null);
  };

  const [documentForm, setDocumentForm] = useState(EMPTY_DOCUMENT_FORM);

  const [holidayForm, setHolidayForm] = useState(EMPTY_HOLIDAY_FORM);

  const [templateForm, setTemplateForm] = useState(EMPTY_TEMPLATE_FORM);

  const [documentFile, setDocumentFile] = useState(null);

  const normalizedSearch = appliedSearch.toLowerCase();

  const canManageHolidays = HOLIDAY_ROLES.includes(getUserRole());

  const loadHolidays = useCallback(async (year) => {
    let result;

    try {
      const { data } = await api.get(`/calendar/public-holidays/year/${year}`);

      if (!Array.isArray(data)) throw new Error("Unexpected holiday response");

      result = {
        items: data
          .map(mapHoliday)
          .sort((a, b) => a.date.localeCompare(b.date)),
      };
    } catch (error) {
      result = {
        error: getHolidayError(
          error,
          "Unable to load holidays. Please try again."
        ),
      };
    }

    setHolidaysByYear((previous) => ({ ...previous, [year]: result }));
  }, []);

  // Each year is requested once, and again only after a change.
  useEffect(() => {
    if (!canManageHolidays || requestedYears.current.has(holidayYear)) return;

    requestedYears.current.add(holidayYear);
    loadHolidays(holidayYear);
  }, [canManageHolidays, holidayYear, loadHolidays]);

  const retryHolidays = () => {
    setHolidaysByYear((previous) => ({ ...previous, [holidayYear]: undefined }));
    loadHolidays(holidayYear);
  };

  const holidayResult = holidaysByYear[holidayYear];
  const holidays = holidayResult?.items;

  /* ---------- Documents and forms ---------- */

  const loadLibrary = useCallback(async (kind) => {
    let result;

    try {
      const { data } = await api.get(LIBRARY_URLS[kind]);

      result = { items: data[kind].map(mapLibraryItem), types: data.types };
    } catch (error) {
      result = {
        error: getReportError(
          error,
          `Unable to load ${kind}. Please try again.`
        ),
      };
    }

    setLibraries((previous) => ({ ...previous, [kind]: result }));
  }, []);

  const activeLibrary = SECTION_LIBRARIES[activeSection];

  // Each list is requested once, when its tab is first opened.
  useEffect(() => {
    if (!activeLibrary || requestedLibraries.current.has(activeLibrary)) return;

    requestedLibraries.current.add(activeLibrary);
    loadLibrary(activeLibrary);
  }, [activeLibrary, loadLibrary]);

  const retryLibrary = (kind) => {
    setLibraries((previous) => ({ ...previous, [kind]: undefined }));
    loadLibrary(kind);
  };

  const updateLibraryItems = (kind, update) =>
    setLibraries((previous) => ({
      ...previous,
      [kind]: { ...previous[kind], items: update(previous[kind].items) },
    }));

  const getLibraryTypes = (kind, defaults) =>
    mergeTypes(
      defaults,
      libraries[kind]?.types || [],
      (libraries[kind]?.items || []).map((item) => item.category)
    );

  const documentTypes = getLibraryTypes("documents", DOCUMENT_TYPES);
  const formTypes = getLibraryTypes("forms", FORM_TYPES);

  const filteredDocuments = useMemo(
    () =>
      filterLibrary(
        libraries.documents?.items || [],
        documentCategory,
        normalizedSearch
      ),
    [libraries.documents, documentCategory, normalizedSearch]
  );

  const filteredForms = useMemo(
    () =>
      filterLibrary(
        libraries.forms?.items || [],
        formCategory,
        normalizedSearch
      ),
    [libraries.forms, formCategory, normalizedSearch]
  );

  /* ---------- Analytics ---------- */

  const loadAnalytics = useCallback(async (month) => {
    let result;

    try {
      const { data } = await api.get("/hr/dashboard/analytics", {
        params: { month },
      });

      if (!data?.cards || !data?.resource_summary) {
        throw new Error("Unexpected analytics response");
      }

      result = { data };
    } catch (error) {
      result = {
        error: getReportError(
          error,
          "Unable to load analytics. Please try again."
        ),
      };
    }

    setAnalyticsByMonth((previous) => ({ ...previous, [month]: result }));
  }, []);

  // Loaded again when the tab is reopened, because changes made in the
  // other tabs also change these totals.
  useEffect(() => {
    if (activeSection === "Analytics") loadAnalytics(selectedMonth);
  }, [activeSection, selectedMonth, loadAnalytics]);

  const retryAnalytics = () => {
    setAnalyticsByMonth((previous) => ({
      ...previous,
      [selectedMonth]: undefined,
    }));
    loadAnalytics(selectedMonth);
  };

  const formatCurrency = (value) =>
    `₹${Number(value || 0).toLocaleString("en-IN")}`;

  const getStatusClasses = (status) => {
    switch (status) {
      case "Approved":
      case "Processed":
      case "Active":
      case "Completed":
        return "bg-[#016630]/10 text-[#016630] border-[#016630]/20";
      case "Upcoming":
        return "bg-[#016630] text-white border-[#016630]";
      case "Pending":
      case "HR Approved":
        return "bg-[#EADBC8]/40 text-[#6B2D1A] border-[#EADBC8]";
      case "Rejected":
        return "bg-[#6B2D1A]/10 text-[#6B2D1A] border-[#6B2D1A]/20";
      default:
        return "bg-[#F8F6F2] text-slate-600 border-slate-200";
    }
  };

  const StatusBadge = ({ status }) => {
    const positive = [
      "Approved",
      "Processed",
      "Active",
      "Completed",
      "Upcoming",
    ].includes(status);

    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold whitespace-nowrap ${getStatusClasses(
          status
        )}`}
      >
        {positive ? (
          <FiCheckCircle size={11} />
        ) : status === "Rejected" ? (
          <FiXCircle size={11} />
        ) : (
          <FiAlertCircle size={11} />
        )}
        {status}
      </span>
    );
  };

  // Runs one documents or forms request at a time.
  const runLibraryAction = async (errorTitle, request) => {
    // Blocks a double-click before the buttons are disabled.
    if (libraryLock.current) return;

    libraryLock.current = true;
    setLibraryBusy(true);

    try {
      await request();
    } catch (error) {
      // The shared API client already handles an expired session.
      if (error?.response?.status !== 401) {
        setLibraryError({
          title: errorTitle,
          message: getReportError(error, "Please try again."),
        });
      }
    } finally {
      libraryLock.current = false;
      setLibraryBusy(false);
    }
  };

  // The API returns a link to the file.
  const viewFile = (kind, item) =>
    runLibraryAction("Unable to Open File", async () => {
      const { data } = await api.get(`${LIBRARY_URLS[kind]}/${item.id}/view`);

      if (!data?.view_url) throw new Error("The file link was not returned.");

      window.open(data.view_url, "_blank");
    });

  const downloadFile = (kind, item) =>
    runLibraryAction("Unable to Download File", async () => {
      const { data } = await api.get(
        `${LIBRARY_URLS[kind]}/${item.id}/download`
      );

      if (!data?.download_url) {
        throw new Error("The download link was not returned.");
      }

      const link = document.createElement("a");
      link.href = data.download_url;
      link.download = item.fileName;
      link.target = "_blank";
      link.rel = "noopener";
      document.body.appendChild(link);
      link.click();
      link.remove();
    });

  const selectFile = (event, extensions, onSelect) => {
    const file = event.target.files?.[0];

    // Lets the same file be chosen again.
    event.target.value = "";
    if (!file) return;

    const message = getFileError(file, extensions);

    if (message) {
      setLibraryError({ title: "File Not Accepted", message });
      return;
    }

    onSelect(file);
  };

  const openAddDocument = () => {
    setEditingItem(null);
    setDocumentForm(EMPTY_DOCUMENT_FORM);
    setDocumentFile(null);
    setModal("document");
  };

  const openEditDocument = (item) => {
    setEditingItem(item);
    setDocumentForm({
      title: item.title,
      category: item.category,
      description: item.description,
      version: item.version,
    });
    setDocumentFile(null);
    setModal("document");
  };

  const openAddHoliday = () => {
    setHolidayForm(EMPTY_HOLIDAY_FORM);
    setModal("holiday");
  };

  const openAddTemplate = () => {
    setEditingItem(null);
    setTemplateForm(EMPTY_TEMPLATE_FORM);
    setModal("template");
  };

  const openEditTemplate = (item) => {
    setEditingItem(item);
    setTemplateForm({
      title: item.title,
      category: item.category,
      description: item.description,
      file: null,
    });
    setModal("template");
  };

  // Adds a new item, or updates the one being edited.
  const saveLibraryItem = (kind, fields, file) => {
    const name = kind === "documents" ? "Document" : "Template";
    const values = Object.entries(fields).map(([key, value]) => [
      key,
      value.trim(),
    ]);

    if (values.some(([, value]) => !value)) {
      setLibraryError({
        title: "Details Missing",
        message: "Please fill in all the fields.",
      });
      return;
    }

    if (!editingItem && !file) {
      setLibraryError({
        title: "File Missing",
        message: "Please choose a file to upload.",
      });
      return;
    }

    const body = new FormData();
    values.forEach(([key, value]) => body.append(key, value));
    if (file) body.append("file", file);

    runLibraryAction(
      `Unable to ${editingItem ? "Update" : "Add"} ${name}`,
      async () => {
        const { data } = editingItem
          ? await api.put(`${LIBRARY_URLS[kind]}/${editingItem.id}`, body)
          : await api.post(LIBRARY_URLS[kind], body);
        const saved = mapLibraryItem(data);

        updateLibraryItems(kind, (items) =>
          editingItem
            ? items.map((item) => (item.id === saved.id ? saved : item))
            : [saved, ...items]
        );
        closeModal();
        setLibrarySuccess(
          `${name} ${editingItem ? "updated" : "added"} successfully.`
        );
      }
    );
  };

  const saveDocument = (event) => {
    event.preventDefault();
    saveLibraryItem(
      "documents",
      {
        title: documentForm.title,
        type: documentForm.category,
        version: documentForm.version,
        description: documentForm.description,
      },
      documentFile
    );
  };

  const saveTemplate = (event) => {
    event.preventDefault();
    saveLibraryItem(
      "forms",
      {
        template_name: templateForm.title,
        type: templateForm.category,
        description: templateForm.description,
      },
      templateForm.file
    );
  };

  const removeLibraryItem = () => {
    const { kind, item } = itemToRemove;
    const name = kind === "documents" ? "Document" : "Template";

    runLibraryAction(`Unable to Remove ${name}`, async () => {
      await api.delete(`${LIBRARY_URLS[kind]}/${item.id}`);

      updateLibraryItems(kind, (items) =>
        items.filter((current) => current.id !== item.id)
      );
      setItemToRemove(null);
      setLibrarySuccess(`${name} removed successfully.`);
    });
  };

  // Save a change, then reload that year from the database.
  const runHolidayAction = async ({ request, year, success, errorTitle }) => {
    // Blocks a double-click before the buttons are disabled.
    if (holidayLock.current) return;

    holidayLock.current = true;
    setHolidayBusy(true);

    try {
      await request();

      requestedYears.current.add(year);
      await loadHolidays(year);
      setHolidayYear(year);
      setModal(null);
      setHolidayToRemove(null);
      setHolidaySuccess(success);
    } catch (error) {
      // The shared API client already handles an expired session.
      if (error?.response?.status !== 401) {
        setHolidayError({
          title: errorTitle,
          message: getHolidayError(error, "Please try again."),
        });
      }
    } finally {
      holidayLock.current = false;
      setHolidayBusy(false);
    }
  };

  const saveHoliday = (event) => {
    event.preventDefault();

    const { date } = holidayForm;
    const description = holidayForm.name.trim();

    if (!description || !date) return;

    const year = date.slice(0, 4);
    const existing = holidaysByYear[year]?.items?.find(
      (item) => item.date === date
    );

    if (existing) {
      setHolidayError({
        title: "Holiday Already Added",
        message: `${existing.name} is already declared on ${existing.displayDate}.`,
      });
      return;
    }

    runHolidayAction({
      request: () =>
        api.post("/calendar/public-holiday", null, {
          params: { holiday_date: date, description },
        }),
      year,
      success: "Holiday added successfully.",
      errorTitle: "Unable to Add Holiday",
    });
  };

  const removeHoliday = () =>
    runHolidayAction({
      request: () =>
        api.delete(`/calendar/public-holidays/${holidayToRemove.id}`),
      year: holidayToRemove.date.slice(0, 4),
      success: "Holiday removed successfully.",
      errorTitle: "Unable to Remove Holiday",
    });

  const sections = [
    {
      label: "Analytics",
      icon: FiBarChart2,
      description: "High-level HR insights",
    },
    {
      label: "Holiday Calendar",
      icon: FiBriefcase,
      description: "Public holidays",
    },
    {
      label: "Policies & Documents",
      icon: FiShield,
      description: "Policies and official documents",
    },
    {
      label: "HR Forms",
      icon: FiClipboard,
      description: "Forms and reusable templates",
    },
  ];

  const ReportHeader = ({ title, description, icon }) => (
    <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5 mb-6">
      <div className="flex items-center gap-4">
        <div className="w-12 h-12 max-lg:shrink-0 rounded-2xl bg-[#016630]/10 text-[#016630] flex items-center justify-center">
          {React.createElement(icon || FiFileText, { size: 22 })}
        </div>

        <div>
          <h2 className="text-xl font-bold text-slate-900">{title}</h2>
          <p className="text-sm text-slate-500 mt-1">{description}</p>
        </div>
      </div>

      <div />
    </div>
  );

  const renderAnalyticsContent = () => {
    const result = analyticsByMonth[selectedMonth];

    if (!result) return renderCardsLoading();

    if (result.error) {
      return renderMessage(
        "Analytics could not be loaded",
        result.error,
        renderRetryButton(retryAnalytics),
        FiBarChart2
      );
    }

    const {
      cards,
      resource_summary: resources,
      month_label: monthLabel,
    } = result.data;

    return (
      <>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {[
            {
              label: "Active Workforce",
              value: cards.active_workforce,
              icon: FiUsers,
              description: "Current active employees",
            },
            {
              label: "Monthly Hours",
              value: `${cards.monthly_hours.toLocaleString("en-IN")}h`,
              icon: FiClock,
              description: `${monthLabel} timesheet total`,
            },
            {
              label: "Net Payroll",
              value: formatCurrency(cards.net_payroll),
              icon: FiDollarSign,
              description: `${monthLabel} payroll`,
            },
            {
              label: "HR Resources",
              value: cards.hr_resources,
              icon: FiLayers,
              description: "Policies, holidays and templates",
            },
          ].map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.label}
                className="bg-white border border-slate-200 rounded-2xl p-5 hover:shadow-lg transition"
              >
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#F8F6F2] flex items-center justify-center text-[#016630]">
                    <Icon size={19} />
                  </div>
                  <FiTrendingUp size={17} className="text-[#016630]" />
                </div>

                <p className="text-xs font-semibold text-slate-500 mt-5">
                  {card.label}
                </p>

                <h3 className="text-2xl font-bold text-slate-900 mt-1">
                  {card.value}
                </h3>

                <p className="text-xs text-slate-400 mt-1">
                  {card.description}
                </p>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-bold text-slate-900">HR Resource Summary</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Centralized resources available to HR
                </p>
              </div>
              <FiActivity className="text-[#016630]" size={20} />
            </div>

            <div className="space-y-3">
              {[
                ["Official Policies", resources.official_policies, FiShield],
                ["Holiday Records", resources.holiday_records, FiCalendar],
                ["HR Templates", resources.hr_templates, FiClipboard],
                ["Pending Monthly Payroll", resources.pending_monthly_payroll, FiClock],
              ].map(([label, value, icon]) => (
                <div
                  key={label}
                  className="flex items-center justify-between p-4 rounded-xl bg-[#F8F6F2]"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center text-[#016630]">
                      {React.createElement(icon, { size: 16 })}
                    </div>
                    <span className="text-sm font-medium text-slate-700">
                      {label}
                    </span>
                  </div>
                  <span className="text-lg font-bold text-slate-900">
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </>
    );
  };

  const renderAnalytics = () => (
    <div className="space-y-6">
      <ReportHeader
        title="HR Analytics"
        description="High-level workforce and HR resource overview"
        icon={FiBarChart2}
      />

      {renderAnalyticsContent()}
    </div>
  );

  const renderMessage = (title, message, action, icon = FiCalendar) => (
    <div className="bg-white border border-slate-200 rounded-2xl px-6 py-14 text-center">
      <div className="mx-auto w-12 h-12 rounded-2xl bg-[#016630]/10 text-[#016630] flex items-center justify-center">
        {React.createElement(icon, { size: 20 })}
      </div>
      <h3 className="mt-4 font-bold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-500">{message}</p>
      {action}
    </div>
  );

  const renderRetryButton = (onRetry) => (
    <button
      type="button"
      onClick={onRetry}
      className="mt-5 px-5 py-2.5 rounded-xl bg-[#016630] text-white text-sm font-semibold hover:bg-[#004B25] transition"
    >
      Try Again
    </button>
  );

  const renderCardsLoading = () => (
    <>
      <div
        className="fixed inset-0 bg-black/40 z-9999 flex items-center justify-center"
        role="status"
      >
        <div className="p-6 flex flex-col items-center gap-3">
          <FiLoader className="animate-spin text-4xl text-[#016630]" />
          <p className="text-gray-800 font-medium">Please wait...</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="h-[186px] animate-pulse bg-white border border-slate-200 rounded-2xl p-5"
          >
            <div className="flex gap-4">
              <div className="w-12 h-12 rounded-xl bg-slate-200" />
              <div className="flex-1 space-y-3 pt-1">
                <div className="h-4 w-1/2 rounded bg-slate-200" />
                <div className="h-3 w-2/3 rounded bg-slate-100" />
              </div>
            </div>
            <div className="mt-5 h-5 w-24 rounded-full bg-slate-100" />
            <div className="mt-5 h-9 rounded-xl bg-slate-100" />
          </div>
        ))}
      </div>
    </>
  );

  // Loading, error and empty states of the documents and forms lists.
  const renderLibraryState = (kind, filteredItems, icon) => {
    const library = libraries[kind];

    if (!library) return renderCardsLoading();

    if (library.error) {
      return renderMessage(
        `${kind === "documents" ? "Documents" : "Forms"} could not be loaded`,
        library.error,
        renderRetryButton(() => retryLibrary(kind)),
        icon
      );
    }

    if (!library.items.length) {
      return renderMessage(
        `No ${kind} added`,
        `No HR ${kind} have been added yet.`,
        null,
        icon
      );
    }

    return filteredItems.length
      ? null
      : renderMessage(
          `No ${kind} found`,
          "Try changing your search or category.",
          null,
          icon
        );
  };

  const renderHolidayList = () => {
    if (!canManageHolidays) {
      return renderMessage(
        "Access Denied",
        "Only HR and Super Admin can manage holidays."
      );
    }

    if (!holidayResult) {
      return renderCardsLoading();
    }

    if (holidayResult.error) {
      return renderMessage(
        "Holidays could not be loaded",
        holidayResult.error,
        renderRetryButton(retryHolidays)
      );
    }

    if (!holidays.length) {
      return renderMessage(
        "No holidays declared",
        `No holidays have been added for ${holidayYear} yet.`
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {holidays.map((holiday) => (
          <div
            key={holiday.id}
            className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-[#016630]/30 hover:shadow-lg transition"
          >
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
              <div className="flex min-w-0 gap-4">
                <div
                  className={`w-12 h-12 shrink-0 rounded-xl flex flex-col items-center justify-center ${
                    holiday.status === "Upcoming"
                      ? "bg-[#016630] text-white"
                      : "bg-[#016630]/10 text-[#016630]"
                  }`}
                >
                  <span className="text-[9px] font-bold">
                    {holiday.displayDate.split(" ")[1]?.toUpperCase()}
                  </span>
                  <span className="text-lg font-bold">
                    {holiday.displayDate.split(" ")[0]}
                  </span>
                </div>

                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 break-words">
                    {holiday.name}
                  </h3>
                  <p className="text-sm text-slate-500 mt-1">
                    {holiday.displayDate} · {holiday.day}
                  </p>
                </div>
              </div>

              <StatusBadge status={holiday.status} />
            </div>

            <div className="mt-4">
              <span className="inline-flex px-2.5 py-1 rounded-full bg-[#EADBC8]/40 text-[#6B2D1A] text-[10px] font-bold">
                {holiday.type}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setHolidayToRemove(holiday)}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-[#6B2D1A]/20 text-[#6B2D1A] text-xs font-bold hover:bg-[#6B2D1A]/5"
            >
              <FiTrash2 size={13} />
              Remove
            </button>
          </div>
        ))}
      </div>
    );
  };

  const renderHolidays = () => (
    <div>
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 max-lg:shrink-0 rounded-2xl bg-[#016630]/10 text-[#016630] flex items-center justify-center">
            <FiBriefcase size={22} />
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Holiday Calendar
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Manage public holidays without duplicating Leave Management
            </p>
          </div>
        </div>

        {canManageHolidays && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-28">
              <Dropdown
                label="Holiday year"
                value={holidayYear}
                options={HOLIDAY_YEARS.map((year) => ({
                  value: year,
                  label: year,
                }))}
                onChange={setHolidayYear}
                className="h-10 rounded-xl border-slate-200 text-sm"
              />
            </div>

            <button
              type="button"
              onClick={openAddHoliday}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#016630] text-white text-sm font-semibold hover:bg-[#004B25] transition shrink-0"
            >
              <FiPlus size={16} />
              Add Public Holiday
            </button>
          </div>
        )}
      </div>

      {renderHolidayList()}
    </div>
  );

  const renderDocuments = () => (
    <div>
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 max-lg:shrink-0 rounded-2xl bg-[#016630]/10 text-[#016630] flex items-center justify-center">
            <FiShield size={22} />
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Policies & Documents
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Central library for official HR policies, compliance documents and company resources
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddDocument}
          disabled={!libraries.documents?.items}
          className="disabled:opacity-60 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#016630] text-white text-sm font-semibold hover:bg-[#004B25] transition shrink-0"
        >
          <FiPlus size={16} />
          Add Document
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 mb-6">
        {["All", ...documentTypes].map(
          (category) => (
            <button
              key={category}
              type="button"
              onClick={() => setDocumentCategory(category)}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition ${
                documentCategory === category
                  ? "bg-[#016630] text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-[#F8F6F2]"
              }`}
            >
              {category}
            </button>
          )
        )}
      </div>

      {renderLibraryState("documents", filteredDocuments, FiShield)}

      {/* A new key replays the card entrance when the filter changes. */}
      <div
        key={`${documentCategory}|${normalizedSearch}`}
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
      >
        {filteredDocuments.map((item, index) => (
          <LibraryCard
            key={item.id}
            item={item}
            icon={<FiFileText size={20} strokeWidth={1.8} />}
            details={[
              ["Version", item.version],
              ["Updated", item.updated],
            ]}
            index={index}
            busy={libraryBusy}
            onView={() => viewFile("documents", item)}
            onDownload={() => downloadFile("documents", item)}
            onEdit={() => openEditDocument(item)}
            onRemove={() => setItemToRemove({ kind: "documents", item })}
          />
        ))}
      </div>
    </div>
  );

  const renderForms = () => (
    <div>
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 max-lg:shrink-0 rounded-2xl bg-[#016630]/10 text-[#016630] flex items-center justify-center">
            <FiClipboard size={22} />
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900">
              HR Forms & Templates
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Reusable HR forms, letters and lifecycle templates
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openAddTemplate}
          disabled={!libraries.forms?.items}
          className="disabled:opacity-60 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#016630] text-white text-sm font-semibold hover:bg-[#004B25] transition shrink-0"
        >
          <FiPlus size={16} />
          Add HR Template
        </button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6">
        {["All", ...formTypes].map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setFormCategory(category)}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition ${
              formCategory === category
                ? "bg-[#016630] text-white"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-[#F8F6F2]"
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {renderLibraryState("forms", filteredForms, FiClipboard)}

      {/* A new key replays the card entrance when the filter changes. */}
      <div
        key={`${formCategory}|${normalizedSearch}`}
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
      >
        {filteredForms.map((item, index) => (
          <LibraryCard
            key={item.id}
            item={item}
            icon={<FiClipboard size={20} strokeWidth={1.8} />}
            details={[
              ["Category", item.category],
              ["Updated", item.updated],
            ]}
            index={index}
            busy={libraryBusy}
            onView={() => viewFile("forms", item)}
            onDownload={() => downloadFile("forms", item)}
            onEdit={() => openEditTemplate(item)}
            onRemove={() => setItemToRemove({ kind: "forms", item })}
          />
        ))}
      </div>
    </div>
  );

  const renderContent = () => {
    switch (activeSection) {
      case "Analytics":
        return renderAnalytics();
      case "Holiday Calendar":
        return renderHolidays();
      case "Policies & Documents":
        return renderDocuments();
      case "HR Forms":
        return renderForms();
      default:
        return renderAnalytics();
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F6F2]">
      <header className="relative md:sticky top-0 z-30 bg-white/90 backdrop-blur-xl border-b border-slate-200">
        <div className="px-5 lg:px-8 py-5">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 max-lg:shrink-0 rounded-2xl bg-[#016630]/10 text-[#016630] flex items-center justify-center">
                <FiLayers size={22} />
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-slate-900">
                    HR Reports & Resources
                  </h1>

                  <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full bg-[#EADBC8]/40 text-[#6B2D1A] text-[9px] font-bold uppercase tracking-wider">
                    HR Control Center
                  </span>
                </div>

                <p className="text-sm text-slate-500 mt-1">
                  Reporting, policies, holidays and reusable HR resources
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {SEARCH_SECTIONS.includes(activeSection) && (
                <SearchBox
                  value={search}
                  appliedValue={appliedSearch}
                  placeholder="Search reports..."
                  onChange={setSearch}
                  onSearch={setAppliedSearch}
                  className="w-full sm:w-64"
                />
              )}

              {activeSection === "Holiday Calendar" && canManageHolidays && (
                <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2">
                  <div className="w-9 h-9 rounded-lg bg-[#016630]/10 text-[#016630] flex items-center justify-center">
                    <FiCalendar size={17} />
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">Holiday Cycle</p>
                    <p className="text-sm font-semibold text-slate-900">
                      January — December {holidayYear}
                    </p>
                  </div>
                </div>
              )}

              {activeSection === "Analytics" && (
                <div className="flex max-sm:flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-500 whitespace-nowrap">
                    Reporting Month
                  </span>
                  <div className="w-48">
                    <Dropdown
                      label="Reporting month"
                      icon={
                        <FiCalendar
                          size={15}
                          className="shrink-0 text-[#016630]"
                        />
                      }
                      value={selectedMonth}
                      options={monthOptions}
                      onChange={setSelectedMonth}
                      className="h-10 rounded-xl border-slate-200 text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="p-5 lg:p-8 max-w-[1700px] mx-auto">
        <div className="mb-7">
          <div className="relative flex items-end border-b border-slate-200 max-lg:overflow-x-auto max-lg:overflow-y-hidden max-lg:[scrollbar-width:none]">
            {sections.map((section) => {
              const Icon = section.icon;
              const active = activeSection === section.label;

              return (
                <button
                  key={section.label}
                  type="button"
                  onClick={() => setActiveSection(section.label)}
                  className={`
                    relative
                    flex items-center gap-2.5
                    min-h-[60px]
                    px-5
                    -mb-px
                    text-sm font-semibold
                    whitespace-nowrap
                    outline-none
                    transition-all duration-200
                    ${
                      active
                        ? `
                          z-20
                          bg-white
                          text-[#016630]
                          rounded-t-[20px]
                          border border-slate-200
                          border-b-white
                          shadow-[0_-5px_16px_rgba(15,23,42,0.045)]
                        `
                        : `
                          z-10
                          border border-transparent
                          rounded-t-[14px]
                          text-slate-500
                          hover:text-slate-800
                          hover:bg-[#FAFAF8]
                        `
                    }
                  `}
                >
                  <span
                    className={`
                      flex items-center justify-center
                      w-9 h-9
                      rounded-[11px]
                      transition-all duration-200
                      ${
                        active
                          ? "bg-[#E6F0EA] text-[#016630]"
                          : "bg-[#F8F8F6] text-slate-500"
                      }
                    `}
                  >
                    <Icon size={17} strokeWidth={1.9} />
                  </span>

                  <span>{section.label}</span>

                  {active && (
                    <span
                      className="
                        absolute
                        -bottom-[1px]
                        left-0
                        right-0
                        h-[10px]
                        bg-white
                        border-x border-slate-200
                      "
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400 mb-5">
          <span>HR</span>
          <FiChevronRight size={12} />
          <span className="text-[#016630] font-semibold">
            {activeSection}
          </span>
        </div>

        {renderContent()}
      </main>

      {modal === "document" && (
        <ModalShell
          title={editingItem ? "Edit HR Document" : "Add HR Document"}
          onClose={() => !libraryBusy && closeModal()}
        >
          <form onSubmit={saveDocument} className="p-6 space-y-4">
            <input
              value={documentForm.title}
              onChange={(e) =>
                setDocumentForm((p) => ({ ...p, title: e.target.value }))
              }
              placeholder="Document title"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-[#016630]"
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Dropdown
                label="Document type"
                value={documentForm.category}
                options={documentTypes.map((type) => ({
                  value: type,
                  label: type,
                }))}
                onChange={(category) =>
                  setDocumentForm((p) => ({ ...p, category }))
                }
                className="h-[50px] rounded-xl border-slate-200 text-sm"
              />

              <input
                value={documentForm.version}
                onChange={(e) =>
                  setDocumentForm((p) => ({ ...p, version: e.target.value }))
                }
                placeholder="Version e.g. 1.0"
                required
                className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-[#016630]"
              />
            </div>

            <textarea
              value={documentForm.description}
              onChange={(e) =>
                setDocumentForm((p) => ({
                  ...p,
                  description: e.target.value,
                }))
              }
              placeholder="Short description"
              rows={4}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-[#016630] resize-none"
              required
            />

            <div className="rounded-2xl border border-dashed border-[#016630]/40 bg-[#F8F6F2] p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white text-[#016630] flex items-center justify-center shrink-0">
                  <FiFileText size={18} />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-slate-800">
                    Attach Policy / HR Document
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    PDF, DOC or DOCX · Maximum 10 MB
                  </p>
                  <label className="inline-flex items-center gap-2 mt-3 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 cursor-pointer hover:bg-white/70">
                    <FiPlus size={15} />
                    Choose File
                    <input
                      type="file"
                      accept={UPLOAD_ACCEPT}
                      className="hidden"
                      onChange={(e) =>
                        selectFile(e, UPLOAD_EXTENSIONS, setDocumentFile)
                      }
                    />
                  </label>

                  {documentFile ? (
                    <p className="text-xs font-semibold text-[#016630] mt-3">
                      Selected: {documentFile.name}
                    </p>
                  ) : editingItem?.fileName ? (
                    <p className="text-xs font-semibold text-slate-500 mt-3">
                      Current file: {editingItem.fileName}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={libraryBusy}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={libraryBusy}
                className="px-5 py-2.5 rounded-xl bg-[#016630] text-white text-sm font-semibold disabled:opacity-60"
              >
                {libraryBusy
                  ? "Saving..."
                  : editingItem
                    ? "Save Changes"
                    : "Add Document"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {modal === "holiday" && (
        <ModalShell
          title="Add Public Holiday"
          description="The holiday will appear in the company calendar."
          onClose={() => !holidayBusy && closeModal()}
        >
          <form onSubmit={saveHoliday} className="p-6 space-y-4">
            <input
              value={holidayForm.name}
              onChange={(e) =>
                setHolidayForm((p) => ({ ...p, name: e.target.value }))
              }
              placeholder="Holiday name"
              aria-label="Holiday name"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-[#016630]"
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="date"
                aria-label="Holiday date"
                value={holidayForm.date}
                min={`${HOLIDAY_YEARS.at(-1)}-01-01`}
                max={`${HOLIDAY_YEARS[0]}-12-31`}
                onChange={(e) =>
                  setHolidayForm((p) => ({ ...p, date: e.target.value }))
                }
                className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-[#016630]"
                required
              />

              <div className="relative">
                <input
                  value={getDayName(holidayForm.date)}
                  readOnly
                  aria-label="Day"
                  placeholder="Day will be calculated"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8F6F2] text-slate-600 outline-none"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-[#016630]">
                  AUTO
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={holidayBusy}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={holidayBusy}
                className="px-5 py-2.5 rounded-xl bg-[#016630] text-white text-sm font-semibold disabled:opacity-60"
              >
                {holidayBusy ? "Adding..." : "Add Holiday"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}

      {holidayToRemove && (
        <ModalShell
          title="Remove Holiday"
          description="This also removes it from the employees' calendar."
          onClose={() => !holidayBusy && setHolidayToRemove(null)}
        >
          <div className="p-6">
            <p className="text-sm text-slate-600">
              Are you sure you want to remove{" "}
              <span className="font-bold text-slate-900">
                {holidayToRemove.name}
              </span>{" "}
              ({holidayToRemove.displayDate})?
            </p>

            <div className="flex justify-end gap-3 pt-6">
              <button
                type="button"
                onClick={() => setHolidayToRemove(null)}
                disabled={holidayBusy}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={removeHoliday}
                disabled={holidayBusy}
                className="px-5 py-2.5 rounded-xl bg-[#6B2D1A] text-white text-sm font-semibold disabled:opacity-60"
              >
                {holidayBusy ? "Removing..." : "Yes, Remove"}
              </button>
            </div>
          </div>
        </ModalShell>
      )}

      {itemToRemove && (
        <ModalShell
          title={
            itemToRemove.kind === "documents"
              ? "Remove Document"
              : "Remove Template"
          }
          description="This cannot be undone."
          onClose={() => !libraryBusy && setItemToRemove(null)}
        >
          <div className="p-6">
            <p className="text-sm text-slate-600">
              Are you sure you want to remove{" "}
              <span className="font-bold text-slate-900">
                {itemToRemove.item.title}
              </span>
              ?
            </p>

            <div className="flex justify-end gap-3 pt-6">
              <button
                type="button"
                onClick={() => setItemToRemove(null)}
                disabled={libraryBusy}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={removeLibraryItem}
                disabled={libraryBusy}
                className="px-5 py-2.5 rounded-xl bg-[#6B2D1A] text-white text-sm font-semibold disabled:opacity-60"
              >
                {libraryBusy ? "Removing..." : "Yes, Remove"}
              </button>
            </div>
          </div>
        </ModalShell>
      )}

      {(holidaySuccess || librarySuccess) && (
        <div
          role="alertdialog"
          aria-label="Success"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-xs rounded-xl bg-white p-6 text-center shadow-xl">
            <FiCheckCircle size={30} className="mx-auto text-[#016630]" />
            <h3 className="mt-3 text-lg font-semibold text-[#016630]">Success</h3>
            <p className="mt-1 text-sm text-gray-600">{holidaySuccess || librarySuccess}</p>
            <button
              type="button"
              onClick={() => {
                setHolidaySuccess("");
                setLibrarySuccess("");
              }}
              className="mt-5 rounded-xl bg-[#016630] px-6 py-2 text-sm text-white hover:bg-[#004B25]"
            >
              OK
            </button>
          </div>
        </div>
      )}

      <ApiErrorModal
        title={holidayError?.title}
        message={holidayError?.message}
        onClose={() => setHolidayError(null)}
      />

      <ApiErrorModal
        title={libraryError?.title}
        message={libraryError?.message}
        onClose={() => setLibraryError(null)}
      />

      {modal === "template" && (
        <ModalShell
          title={editingItem ? "Edit HR Template" : "Add HR Template"}
          onClose={() => !libraryBusy && closeModal()}
        >
          <form onSubmit={saveTemplate} className="p-6 space-y-4">
            <input
              value={templateForm.title}
              onChange={(e) =>
                setTemplateForm((p) => ({ ...p, title: e.target.value }))
              }
              placeholder="Template title e.g. Offer Letter Template"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-[#016630]"
              required
            />

            <Dropdown
              label="Template type"
              value={templateForm.category}
              options={formTypes.map((type) => ({
                value: type,
                label: type,
              }))}
              onChange={(category) =>
                setTemplateForm((p) => ({ ...p, category }))
              }
              className="h-[50px] rounded-xl border-slate-200 text-sm"
            />

            <textarea
              value={templateForm.description}
              onChange={(e) =>
                setTemplateForm((p) => ({
                  ...p,
                  description: e.target.value,
                }))
              }
              placeholder="Short description"
              rows={4}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-[#016630] resize-none"
              required
            />

            <div className="rounded-2xl border border-dashed border-[#6B2D1A]/30 bg-[#F8F6F2] p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-white text-[#6B2D1A] flex items-center justify-center shrink-0">
                  <FiFileText size={18} />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold text-slate-800">
                    Upload Template File
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    PDF, DOC or DOCX · Maximum 10 MB
                  </p>

                  <label className="inline-flex items-center gap-2 mt-3 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 cursor-pointer">
                    <FiPlus size={15} />
                    Choose Template
                    <input
                      type="file"
                      accept={UPLOAD_ACCEPT}
                      className="hidden"
                      onChange={(e) =>
                        selectFile(e, UPLOAD_EXTENSIONS, (file) =>
                          setTemplateForm((p) => ({ ...p, file }))
                        )
                      }
                    />
                  </label>

                  {templateForm.file ? (
                    <p className="text-xs font-semibold text-[#6B2D1A] mt-3">
                      Selected: {templateForm.file.name}
                    </p>
                  ) : editingItem?.fileName ? (
                    <p className="text-xs font-semibold text-slate-500 mt-3">
                      Current file: {editingItem.fileName}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={libraryBusy}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={libraryBusy}
                className="px-5 py-2.5 rounded-xl bg-[#016630] text-white text-sm font-semibold disabled:opacity-60"
              >
                {libraryBusy
                  ? "Saving..."
                  : editingItem
                    ? "Save Changes"
                    : "Add Template"}
              </button>
            </div>
          </form>
        </ModalShell>
      )}
    </div>
  );
};

export default HRReports;
