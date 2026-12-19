import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiUsers,
  FiCalendar,
  FiClock,
  FiCheckCircle,
  FiArrowUpRight,
  FiChevronLeft,
  FiChevronRight,
  FiChevronDown,
  FiLoader,
  FiX,
  FiDollarSign,
  FiFileText,
  FiSearch,
} from "react-icons/fi";
import api from "../api/axios";
import ApiErrorModal from "../container/ApiErrorModal";
import { getApiErrorMessage } from "../utils/apiErrorHandler";

const PAGE_SIZE = 5;
const FETCH_PAGE_SIZE = 100;
const MONTH_OPTION_COUNT = 12;
const HOLIDAY_CARD_COUNT = 4;

const STATUS_OPTIONS = [
  { value: "finalized", label: "Finalized" },
  { value: "pending", label: "Pending" },
  { value: "all", label: "All employees" },
];

// Employees listed by each drawer.
const DRAWER_STATUS = {
  employees: "all",
  pending: "pending",
  finalized: "finalized",
  month: "finalized",
};

const filterByStatus = (employees, status) =>
  status === "all"
    ? employees
    : employees.filter(
        (employee) => employee.isFinalized === (status === "finalized")
      );

const getSummaryKey = (month, search) => `${month}|${search}`;

const toDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;

// Current month first, followed by the previous months.
const getMonthOptions = () => {
  const now = new Date();

  return Array.from({ length: MONTH_OPTION_COUNT }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);

    return {
      value: toDateKey(date).slice(0, 7),
      label: date.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      }),
    };
  });
};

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

const formatStatus = (status) =>
  status
    ? status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()
    : "-";

// Map a Finalization Activity row to the fields used by this page.
const mapEmployee = (row) => ({
  id: row.employee_id,
  name: row.name,
  initial: row.initial,
  code: row.employee_id,
  department: row.department || "-",
  isActive: row.is_active,
  isFinalized: row.is_finalized,
  status: formatStatus(row.status),
  hours: row.total_hours,
  daysWorked: row.days_worked,
  workingDays: row.working_days,
  finalizedOn: formatDate(row.finalized_on),
  finalizedAt: row.finalized_on,
  finalizedBy: row.finalized_by,
});

const mapLeaveRequest = (row) => ({
  id: row.leave_id,
  name: row.employee_name,
  code: row.employee_id,
  department: row.department || "-",
  leaveType: row.leave_type_label || row.leave_type || "-",
  from: formatDate(row.start_date),
  to: formatDate(row.end_date),
  days: row.duration ?? "-",
  status: formatStatus(row.status),
});

const mapHoliday = (row) => {
  const value = row.holiday_date || row.date;
  const date = new Date(`${value}T00:00:00`);

  return {
    value,
    month: date.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
    date: String(date.getDate()).padStart(2, "0"),
    name: row.description?.trim() || "Public Holiday",
    day: date.toLocaleDateString("en-US", { weekday: "long" }),
    isUpcoming: value >= toDateKey(new Date()),
  };
};

// Collect every page of a list. Up to 100 records need only one request.
const fetchAllPages = async (fetchPage) => {
  const first = await fetchPage(1);
  const items = [...first.items];

  for (let page = 2; page <= first.totalPages; page += 1) {
    items.push(...(await fetchPage(page)).items);
  }

  return { data: first.data, items };
};

const fetchSummary = async (month, search) => {
  const { data, items } = await fetchAllPages(async (page) => {
    const response = await api.get("/hr/dashboard/summary", {
      params: {
        month,
        search: search || undefined,
        status: "all",
        page,
        page_size: FETCH_PAGE_SIZE,
      },
    });
    const activity = response.data.finalization_activity;

    return {
      data: response.data,
      items: activity.items,
      totalPages: activity.total_pages,
    };
  });

  return { summary: data, employees: items.map(mapEmployee) };
};

const fetchPendingLeave = async () => {
  const { items } = await fetchAllPages(async (page) => {
    const { data } = await api.get("/hr/leave/requests", {
      params: { status: "pending", page, page_size: FETCH_PAGE_SIZE },
    });

    return { items: data.items, totalPages: data.pagination.total_pages };
  });

  return items.map(mapLeaveRequest);
};


/* =========================================================
   DROPDOWN
   Shared with the Leave Management filters.
   ========================================================= */

export const Dropdown = ({
  label,
  icon,
  value,
  options,
  onChange,
  className = "",
}) => {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const selected = options.find((option) => option.value === value);

  // Close when the user clicks outside.
  useEffect(() => {
    if (!open) return undefined;

    const closeOutside = (event) => {
      if (!wrapperRef.current?.contains(event.target)) setOpen(false);
    };

    document.addEventListener("mousedown", closeOutside);

    return () => document.removeEventListener("mousedown", closeOutside);
  }, [open]);

  // Escape closes the list; the arrow keys move through the options.
  const handleKeyDown = (event) => {
    const buttons = [...wrapperRef.current.querySelectorAll("button")];

    if (event.key === "Escape") {
      setOpen(false);
      buttons[0].focus();
    } else if (open && ["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      const index = buttons.indexOf(document.activeElement) + step;
      buttons[Math.min(buttons.length - 1, Math.max(0, index))].focus();
    }
  };

  return (
    <div className="relative" ref={wrapperRef} onKeyDown={handleKeyDown}>
      <button
        type="button"
        aria-label={`${label}: ${selected?.label}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`flex w-full cursor-pointer items-center gap-2.5 border bg-white px-3 font-semibold text-[#17251B] outline-none transition-colors hover:border-[#9DB89A] focus-visible:border-[#4D8B4F] focus-visible:ring-2 focus-visible:ring-[#4D8B4F]/20 ${className}`}
      >
        {icon}
        <span className="flex-1 truncate text-left">{selected?.label}</span>
        <FiChevronDown
          size={15}
          className={`shrink-0 text-[#4A554D] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute right-0 top-full z-50 mt-1.5 max-h-64 w-full min-w-max overflow-y-auto rounded-xl border border-[#D6DED6] bg-white p-1.5 shadow-xl"
        >
          {options.map((option) => {
            const isSelected = option.value === value;

            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-value={option.value}
                onClick={() => {
                  setOpen(false);
                  onChange(option.value);
                }}
                className={`block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm outline-none transition-colors focus-visible:bg-[#F1F6F0] ${
                  isSelected
                    ? "bg-[#E8F2E5] font-semibold text-[#285C32]"
                    : "text-[#17251B] hover:bg-[#F1F6F0]"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};


/* =========================================================
   HR DASHBOARD
   ========================================================= */

const HRDashboard = () => {
  const navigate = useNavigate();
  const [drawer, setDrawer] = useState(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [monthOptions] = useState(getMonthOptions);
  const [selectedMonth, setSelectedMonth] = useState(monthOptions[0].value);
  const [statusFilter, setStatusFilter] = useState("finalized");
  const [page, setPage] = useState(1);

  // Responses kept by month and search, so revisiting them needs no request.
  const [results, setResults] = useState({});
  const [failedKeys, setFailedKeys] = useState({});
  const [reload, setReload] = useState(0);
  const [apiError, setApiError] = useState(null);

  const [holidays, setHolidays] = useState([]);
  const [holidaysState, setHolidaysState] = useState("loading");

  const [leaveItems, setLeaveItems] = useState([]);
  const [leaveState, setLeaveState] = useState("loading");

  // Everything loaded or currently loading. Prevents duplicate requests.
  const requested = useRef(new Set());

  const [acceptingId, setAcceptingId] = useState(null);
  const acceptInProgress = useRef(false);

  /* =======================================================
     SEARCH
     Wait for typing to pause before searching on the backend.
     ======================================================= */

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const nextSearch = search.trim();

      if (nextSearch !== debouncedSearch) {
        setDebouncedSearch(nextSearch);
        setPage(1);
      }
    }, 400);

    return () => window.clearTimeout(timeoutId);
  }, [search, debouncedSearch]);

  /* =======================================================
     DASHBOARD SUMMARY
     One response per month supplies the cards, drawers and table.
     Only a new month or search term needs another request.
     ======================================================= */

  useEffect(() => {
    const loadSummary = async (searchText) => {
      const key = getSummaryKey(selectedMonth, searchText);

      if (requested.current.has(key)) return;
      requested.current.add(key);

      try {
        setFailedKeys((prev) => ({ ...prev, [key]: false }));

        const result = await fetchSummary(selectedMonth, searchText);

        setResults((prev) => ({ ...prev, [key]: result }));
      } catch (error) {
        requested.current.delete(key);
        setFailedKeys((prev) => ({ ...prev, [key]: true }));

        // The shared API client handles expired sessions.
        if (error?.response?.status === 401) return;

        setApiError({
          title: "Unable to Load HR Dashboard",
          message: getApiErrorMessage(
            error,
            "Unable to load the HR dashboard. Please try again."
          ),
          onRetry: () => setReload((current) => current + 1),
        });
      }
    };

    loadSummary("");
    if (debouncedSearch) loadSummary(debouncedSearch);
  }, [selectedMonth, debouncedSearch, reload]);

  /* =======================================================
     HOLIDAYS
     The same list as the Public Holidays table on the Timesheet page.
     ======================================================= */

  useEffect(() => {
    if (requested.current.has("holidays")) return;
    requested.current.add("holidays");

    const loadHolidays = async () => {
      try {
        const { data } = await api.get(
          "/calendar/public-holidays/current-year"
        );

        setHolidays(
          (data || [])
            .map(mapHoliday)
            .sort((a, b) => a.value.localeCompare(b.value))
        );
        setHolidaysState("ready");
      } catch {
        // Shown inside the holiday card so the dashboard stays usable.
        setHolidaysState("error");
      }
    };

    loadHolidays();
  }, []);

  /* =======================================================
     PENDING LEAVE REQUESTS
     The summary only has their count, so the records are loaded
     the first time they are opened and reused afterwards.
     ======================================================= */

  const loadLeaveRequests = async () => {
    if (requested.current.has("leaveRequests")) return;
    requested.current.add("leaveRequests");
    setLeaveState("loading");

    try {
      setLeaveItems(await fetchPendingLeave());
      setLeaveState("ready");
    } catch (error) {
      requested.current.delete("leaveRequests");
      setLeaveState("error");

      if (error?.response?.status === 401) return;

      setApiError({
        title: "Unable to Load Leave Requests",
        message: getApiErrorMessage(
          error,
          "Unable to load leave requests. Please try again."
        ),
        onRetry: loadLeaveRequests,
      });
    }
  };

  /* =======================================================
     DERIVED DATA
     Status and page changes reuse the loaded employees.
     ======================================================= */

  const summaryKey = getSummaryKey(selectedMonth, "");
  const tableKey = getSummaryKey(selectedMonth, debouncedSearch);
  const summary = results[summaryKey]?.summary;
  const monthEmployees = results[summaryKey]?.employees || [];
  const activity = summary?.finalization_activity;

  const tableResult = results[tableKey];
  const loading = !tableResult && !failedKeys[tableKey];
  const tableEmployees = filterByStatus(
    tableResult?.employees || [],
    statusFilter
  );
  const totalPages = Math.max(1, Math.ceil(tableEmployees.length / PAGE_SIZE));
  const firstIndex = (page - 1) * PAGE_SIZE;
  const employees = tableEmployees.slice(firstIndex, firstIndex + PAGE_SIZE);

  // Nothing has been loaded yet, so the whole page is a placeholder.
  const firstLoad =
    Object.keys(results).length === 0 && !failedKeys[summaryKey];

  const isLeaveDrawer = drawer === "leaveRequests";
  const summaryState = summary
    ? "ready"
    : failedKeys[summaryKey]
      ? "error"
      : "loading";
  const drawerItems = isLeaveDrawer
    ? leaveItems
    : filterByStatus(monthEmployees, DRAWER_STATUS[drawer] || "all");

  // Never show a misleading zero while loading or after a failure.
  const placeholder = summaryState === "loading" ? <ValueSkeleton /> : "–";

  const currentMonth = {
    label:
      summary?.month_label ||
      monthOptions.find((month) => month.value === selectedMonth)?.label,
    totalEmployees: summary?.total_employees.count ?? placeholder,
    leaveApproval: summary?.leave_approval.count ?? placeholder,
    payrollApproval: summary?.payroll_approval.count ?? placeholder,
    pendingFinalization: summary?.pending_finalization.count ?? placeholder,
    finalizedEmployees: summary?.finalized_timesheets.finalized ?? placeholder,
    finalizedTotal: summary?.finalized_timesheets.total ?? placeholder,
    completion: summary?.finalized_timesheets.percentage ?? 0,
  };

  // Next holidays first, then the most recent ones.
  const upcomingHolidays = holidays.filter((holiday) => holiday.isUpcoming);
  const cardHolidays = [
    ...upcomingHolidays,
    ...holidays.filter((holiday) => !holiday.isUpcoming).reverse(),
  ].slice(0, HOLIDAY_CARD_COUNT);

  const getEmptyMessage = () => {
    if (!tableResult) return "Employees could not be loaded";
    if (debouncedSearch || statusFilter === "all") return "No employees found";

    return statusFilter === "finalized"
      ? `No timesheets finalized for ${currentMonth.label} yet`
      : `No pending timesheets for ${currentMonth.label}`;
  };

  /* =======================================================
     DRAWER
     ======================================================= */

  const openDrawer = (type) => {
    if (type === "leaveRequests") {
      // Requests accepted earlier are no longer pending.
      setLeaveItems((items) =>
        items.filter((item) => item.status === "Pending")
      );
      loadLeaveRequests();
    }

    setDrawer(type);
  };

  /* =======================================================
     OPEN THE EXISTING PAYROLL PAGE FOR THIS EMPLOYEE
     Uses the employee code as the connection key and keeps the month.
     ======================================================= */
  const openEmployeePayroll = (employee) => {
    navigate(
      `/hr-dashboard/payroll?employee=${encodeURIComponent(employee.code)}&month=${selectedMonth}`
    );
  };

  const closeDrawer = () => {
    setDrawer(null);
  };

  /* =======================================================
     ACCEPT LEAVE
     ======================================================= */

  const acceptLeave = async (leaveId) => {
    // The ref blocks a second click before the button re-renders as disabled.
    if (acceptInProgress.current) return;

    acceptInProgress.current = true;
    setAcceptingId(leaveId);

    try {
      await api.post(`/hr/leave/requests/${leaveId}/decision`, {
        status: "approved",
      });

      setLeaveItems((previousItems) =>
        previousItems.map((item) =>
          item.id === leaveId ? { ...item, status: "Approved" } : item
        )
      );

      // Only the summary counts changed. Keep the current ones on screen
      // until the new response arrives, and drop the other months.
      requested.current.forEach((key) => {
        if (key.endsWith("|")) requested.current.delete(key);
      });
      setResults((prev) =>
        Object.fromEntries(
          Object.entries(prev).filter(
            ([key]) => key === summaryKey || !key.endsWith("|")
          )
        )
      );
      setReload((current) => current + 1);
    } catch (error) {
      if (error?.response?.status === 401) return;

      const detail = error?.response?.data?.detail;

      setApiError({
        title: "Leave Approval Failed",
        message:
          error?.response?.status < 500 && typeof detail === "string" && detail
            ? detail
            : getApiErrorMessage(
                error,
                "Unable to approve the leave request. Please try again."
              ),
      });
    } finally {
      acceptInProgress.current = false;
      setAcceptingId(null);
    }
  };

  /* =======================================================
     RENDER
     ======================================================= */

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#17251B]">

      {/* Shown over the skeleton while loading, and while saving. */}
      {(summaryState === "loading" || acceptingId !== null) && (
        <div className="fixed inset-0 bg-black/40 z-9999 flex items-center justify-center" role="status">
          <div className="p-6 flex flex-col items-center gap-3">
            <FiLoader className="animate-spin text-4xl text-green-800" />
            <p className="text-gray-800 font-medium">Please wait...</p>
          </div>
        </div>
      )}

      {apiError && (
        <ApiErrorModal
          title={apiError.title}
          message={apiError.message}
          onRetry={
            apiError.onRetry
              ? () => {
                  setApiError(null);
                  apiError.onRetry();
                }
              : undefined
          }
          onClose={() => setApiError(null)}
        />
      )}

      {firstLoad ? (
        <DashboardSkeleton />
      ) : (
      <main className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8">

        {/* =================================================
            HEADER
            ================================================= */}

        <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">

          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#4D8B4F]" />

              <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#6B2D1A]">
                HR Operations
              </span>
            </div>

            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#17251B] sm:text-3xl">
              HR Dashboard
            </h1>

            <p className="mt-1 text-sm text-[#465149]">
              Monitor employee timesheets, finalization and payroll readiness.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">

            {/* SEARCH */}

            <div className="relative">
              <FiSearch
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#465149]"
              />

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search employee..."
                className="h-10 w-[210px] rounded-lg border border-[#D6DED6] bg-white pl-9 pr-3 text-sm shadow-sm outline-none transition-all duration-200 placeholder:text-[#68756C] hover:border-[#C5D0C5] focus:border-[#4D8B4F] focus:ring-2 focus:ring-[#4D8B4F]/10"
              />
            </div>

            {/* MONTH DROPDOWN */}

            <div className="relative">
              <Dropdown
                label="Month"
                icon={<FiCalendar size={15} className="text-[#35733C]" />}
                value={selectedMonth}
                options={monthOptions}
                onChange={(month) => {
                  setSelectedMonth(month);
                  setPage(1);
                }}
                className="h-10 min-w-[205px] rounded-lg border-[#D6DED6] text-sm shadow-sm"
              />
            </div>

          </div>
        </div>


        {/* =================================================
            TOP KPI CARDS
            ================================================= */}

        <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">

          {/* TOTAL EMPLOYEES */}

          <KpiCard
            title="Total Employees"
            value={currentMonth.totalEmployees}
            description="Company workforce"
            icon={<FiUsers size={18} />}
            onClick={() => openDrawer("employees")}
            iconBg="bg-[#4D8B4F]"
            cardBg="bg-[#F0F5EE]"
            border="border-[#D9E5D6]"
            valueColor="text-[#285C32]"
            bottom={
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#35733C]">
                  Current workforce
                </span>
                <FiArrowUpRight size={13} className="text-[#35733C]" />
              </div>
            }
          />

          {/* LEAVE APPROVAL */}

          <KpiCard
            title="Leave Approval"
            value={currentMonth.leaveApproval}
            description="Pending leave requests"
            icon={<FiFileText size={18} />}
            onClick={() => openDrawer("leaveRequests")}
            iconBg="bg-[#6B2D1A]"
            cardBg="bg-[#F8F0EC]"
            border="border-[#E8DAD3]"
            valueColor="text-[#6B2D1A]"
            bottom={
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#6B2D1A]">
                  Review pending requests
                </span>
                <FiArrowUpRight size={13} className="text-[#6B2D1A]" />
              </div>
            }
          />

          {/* PAYROLL APPROVAL */}

          <KpiCard
            title="Payroll Approval"
            value={currentMonth.payrollApproval}
            description="Pending HR payroll review"
            icon={<FiDollarSign size={18} />}
            onClick={() => openDrawer("payroll")}
            iconBg="bg-[#B7791F]"
            cardBg="bg-[#FFF7E6]"
            border="border-[#EAD9AE]"
            valueColor="text-[#9A6700]"
            bottom={
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#9A6700]">
                  Review and approve payroll
                </span>
                <FiArrowUpRight size={13} className="text-[#9A6700]" />
              </div>
            }
          />

          {/* PENDING FINALIZATION */}

          <KpiCard
            title="Pending Finalization"
            value={currentMonth.pendingFinalization}
            description="Awaiting manager finalization"
            icon={<FiClock size={18} />}
            onClick={() => openDrawer("pending")}
            iconBg="bg-[#A04B22]"
            cardBg="bg-[#FFF4EC]"
            border="border-[#EDDCCF]"
            valueColor="text-[#8A3D20]"
            bottom={
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#8A3D20]">
                  Manager workflow
                </span>
                <FiArrowUpRight size={13} className="text-[#8A3D20]" />
              </div>
            }
          />

          {/* FINALIZED TIMESHEETS */}

          <KpiCard
            title="Finalized Timesheets"
            value={
              <>
                {currentMonth.finalizedEmployees}
                <span className="ml-1 text-[17px] font-semibold text-[#465149]">
                  / {currentMonth.finalizedTotal}
                </span>
              </>
            }
            description="Monthly completion"
            icon={
              summaryState === "loading" ? (
                <Skeleton className="h-14 w-14 rounded-full" />
              ) : (
                <FinalizationRing percentage={currentMonth.completion} />
              )
            }
            iconBg="bg-transparent"
            cardBg="bg-[#F0F5EE]"
            border="border-[#D9E5D6]"
            valueColor="text-[#35733C]"
            bottom={
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[#35733C]">
                  {summary ? `${currentMonth.completion}% completed` : placeholder}
                </span>
                <FiArrowUpRight size={13} className="text-[#35733C]" />
              </div>
            }
            onClick={() => openDrawer("finalized")}
          />

        </div>


        {/* =================================================
            MAIN DASHBOARD WORKSPACE
            ================================================= */}

        <div className="mb-5">

          {/* FINALIZATION ACTIVITY */}
          <section className="overflow-hidden rounded-[22px] border border-[#DDE4DE] bg-white shadow-[0_8px_30px_rgba(23,37,27,0.035)]">
            {/* HEADER */}
            <div className="border-b border-[#E9EDE9] px-5 py-5 sm:px-6">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-[#EEF5EC] text-[#35733C]">
                    <FiCheckCircle size={18} strokeWidth={2} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-[#17251B]">Finalization Activity</h2>
                      <span className="rounded-full bg-[#F1F5F0] px-2 py-0.5 text-[12px] font-semibold text-[#465149]">{currentMonth.label}</span>
                    </div>
                    <p className="mt-1 text-[13px] leading-5 text-[#465149]">Employee timesheet finalization for the month</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Dropdown
                    label="Filter by status"
                    value={statusFilter}
                    options={STATUS_OPTIONS}
                    onChange={(status) => {
                      setStatusFilter(status);
                      setPage(1);
                    }}
                    className="h-[43px] min-w-[160px] rounded-[11px] border-[#D9E3D7] text-xs"
                  />
                  <div className="flex h-[43px] min-w-[160px] items-center justify-between gap-2 rounded-[11px] border border-[#D9E3D7] bg-[#FAFCFA] px-3.5">
                    <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#465149]">Finalized</p>
                    <p className="whitespace-nowrap text-[13px] font-semibold text-[#285C32]">
                      {activity?.finalized ?? placeholder}
                      <span className="ml-1 font-normal text-[#465149]">/ {activity?.total ?? placeholder}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openDrawer("finalized")}
                    className="group flex h-[43px] min-w-[160px] items-center justify-between gap-2 rounded-[11px] border border-[#D9E3D7] bg-white px-3.5 text-[12px] font-semibold text-[#35733C] transition-all duration-200 hover:border-[#BFD2BB] hover:bg-[#F8FBF7] active:scale-[0.98]"
                  >
                    View all
                    <FiChevronRight size={13} className="transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>
            </div>
            {/* EMPLOYEE RECORDS */}
            <div className="border-t border-[#EDF1ED] px-5 py-6 sm:px-7">
              {/* DESKTOP TABLE */}
              <div
                aria-busy={loading}
                className="overflow-hidden rounded-[16px] border border-[#DEE5DE] bg-white"
              >
                <div className="hidden grid-cols-[minmax(270px,1fr)_120px_135px_150px_42px] items-center border-b border-[#E7ECE7] bg-[#F8FAF8] px-5 py-3.5 sm:grid">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.13em] text-[#465149]">
                    Employee
                  </span>
                  <span className="text-[12px] font-semibold uppercase tracking-[0.13em] text-[#465149]">
                    Days worked
                  </span>
                  <span className="text-[12px] font-semibold uppercase tracking-[0.13em] text-[#465149]">
                    Monthly hours
                  </span>
                  <span className="text-[12px] font-semibold uppercase tracking-[0.13em] text-[#465149]">
                    Finalized
                  </span>
                  <span />
                </div>

                {employees.map((employee, index) => (
                  <button
                    key={employee.id}
                    type="button"
                    onClick={() => openEmployeePayroll(employee)}
                    className={`group relative grid w-full grid-cols-1 items-center gap-4 px-4 py-4 text-left transition-colors duration-200 hover:bg-[#FBFCFB] sm:grid-cols-[minmax(270px,1fr)_120px_135px_150px_42px] sm:gap-0 sm:px-5 ${index !== employees.length - 1
                        ? "border-b border-[#EDF0ED]"
                        : ""
                      }`}
                  >
                    <span className="absolute left-0 top-0 h-full w-[3px] bg-[#4D8B4F] opacity-0 transition-opacity duration-200 group-hover:opacity-100" />

                    {/* EMPLOYEE */}
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="relative shrink-0">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#DCE8DA] bg-[#F1F6F0] text-[14px] font-semibold text-[#35733C]">
                          {employee.initial}
                        </div>
                        <span className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white ${employee.isActive ? "bg-[#4D8B4F]" : "bg-[#C7CEC7]"}`} />
                      </div>

                      <div className="min-w-0">
                        <div className="flex min-w-0 items-center gap-2">
                          <p className="truncate text-[14px] font-semibold text-[#17251B]">
                            {employee.name}
                          </p>
                          <span className={`hidden rounded-md px-1.5 py-1 text-[11px] font-semibold md:inline-flex ${employee.isFinalized ? "bg-[#EDF6EB] text-[#35733C]" : "bg-[#FFF1E6] text-[#8A3D20]"}`}>
                            {employee.status}
                          </span>
                        </div>

                        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[12px] text-[#465149]">
                          <span className="font-medium text-[#465149]">{employee.code}</span>
                          <span className="h-1 w-1 shrink-0 rounded-full bg-[#C7CEC7]" />
                          <span className="truncate">{employee.department}</span>
                        </div>
                      </div>
                    </div>

                    {/* DAYS WORKED */}
                    <div className="hidden sm:block">
                      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#465149]">
                        Worked
                      </p>
                      <div className="mt-1 flex items-baseline gap-1">
                        <span className="text-[15px] font-semibold text-[#253329]">
                          {employee.daysWorked}
                        </span>
                        <span className="text-[12px] text-[#465149]">
                          / {employee.workingDays} days
                        </span>
                      </div>
                    </div>

                    {/* MONTHLY HOURS */}
                    <div className="hidden sm:block">
                      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#465149]">
                        Total hours
                      </p>
                      <p className="mt-1 text-[15px] font-semibold text-[#253329]">
                        {employee.hours}h
                      </p>
                    </div>

                    {/* FINALIZED */}
                    <div className="hidden sm:block">
                      <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#465149]">
                        Finalized
                      </p>
                      <p className="mt-1 text-[12px] font-medium text-[#465149]">
                        {employee.finalizedOn}
                      </p>
                    </div>

                    {/* ACTION */}
                    <div className="absolute right-4 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg border border-[#E1E7E1] bg-white text-[#465149] transition-all duration-200 group-hover:border-[#C8D9C5] group-hover:bg-[#F1F7EF] group-hover:text-[#35733C] sm:static sm:translate-y-0">
                      <FiChevronRight
                        size={14}
                        className="transition-transform duration-200 group-hover:translate-x-0.5"
                      />
                    </div>

                    {/* MOBILE MONTHLY SUMMARY */}
                    <div className="ml-[58px] grid grid-cols-3 gap-2 pr-9 sm:hidden">
                      <div className="rounded-lg border border-[#E8ECE8] bg-[#F8FAF8] px-2.5 py-2">
                        <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#465149]">
                          Days
                        </p>
                        <p className="mt-0.5 text-[12px] font-semibold text-[#344238]">
                          {employee.daysWorked} / {employee.workingDays}
                        </p>
                      </div>

                      <div className="rounded-lg border border-[#E8ECE8] bg-[#F8FAF8] px-2.5 py-2">
                        <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#465149]">
                          Hours
                        </p>
                        <p className="mt-0.5 text-[12px] font-semibold text-[#344238]">
                          {employee.hours}h
                        </p>
                      </div>

                      <div className="rounded-lg border border-[#E8ECE8] bg-[#F8FAF8] px-2.5 py-2">
                        <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#465149]">
                          Finalized
                        </p>
                        <p className="mt-0.5 truncate text-[12px] font-semibold text-[#344238]">
                          {employee.finalizedOn}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}

                {loading && (
                  <div role="status" aria-label="Loading employees">
                    <EmployeeRowsSkeleton />
                  </div>
                )}

                {!loading && employees.length === 0 && (
                  <div className="px-5 py-14 text-center" role="status">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#E2E8E2] bg-[#F7F9F7] text-[#465149]">
                      <FiSearch size={16} />
                    </div>
                    <p className="mt-3 text-[13px] font-semibold text-[#465149]">
                      {getEmptyMessage()}
                    </p>
                    {tableResult && debouncedSearch && (
                      <p className="mt-1 text-[12px] text-[#465149]">
                        Try another employee name or ID.
                      </p>
                    )}
                    {tableResult && !debouncedSearch && statusFilter === "finalized" && monthEmployees.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setStatusFilter("pending");
                          setPage(1);
                        }}
                        className="mt-3 cursor-pointer rounded-lg border border-[#D9E3D7] bg-white px-3.5 py-2 text-[12px] font-semibold text-[#35733C] transition hover:bg-[#F1F6F0]"
                      >
                        View {monthEmployees.length} pending employees
                      </button>
                    )}
                  </div>
                )}
              </div>

              {employees.length > 0 && (
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#4D8B4F]" />
                    <span className="text-[12px] text-[#465149]">
                      Showing {firstIndex + 1}–{firstIndex + employees.length} of{" "}
                      {tableEmployees.length} employees
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Previous page"
                      disabled={page <= 1}
                      onClick={() => setPage(page - 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D9E3D7] bg-white text-[#35733C] transition hover:bg-[#F8FBF7] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <FiChevronLeft size={14} />
                    </button>
                    <span className="text-[12px] text-[#465149]">
                      Page {page} of {totalPages}
                    </span>
                    <button
                      type="button"
                      aria-label="Next page"
                      disabled={page >= totalPages}
                      onClick={() => setPage(page + 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D9E3D7] bg-white text-[#35733C] transition hover:bg-[#F8FBF7] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <FiChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

        </div>

        {/* =================================================
            HR OPERATIONS
            ================================================= */}

        <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-2">

          {/* UPCOMING HOLIDAYS */}
          <section className="overflow-hidden rounded-2xl border border-[#DCE4DC] bg-white shadow-[0_3px_12px_rgba(40,92,50,0.035)]">

            <div className="flex items-center justify-between border-b border-[#E5EAE5] bg-[#F7F9F6] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F5E9E3] text-[#6B2D1A]">
                  <FiCalendar size={15} />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#17251B]">
                    {holidaysState === "ready" && upcomingHolidays.length === 0
                      ? "Public Holidays"
                      : "Upcoming Holidays"}
                  </h2>
                  <p className="mt-0.5 text-[12px] text-[#465149]">Company holiday calendar</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openDrawer("holidays")}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7D7CF] bg-white px-3 py-1.5 text-[12px] font-bold text-[#6B2D1A] shadow-sm transition-all hover:border-[#D7BFAF] hover:bg-[#FFF9F5]"
              >
                View calendar
                <FiChevronRight size={12} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2">
              {holidaysState === "loading" && (
                <>
                  {Array.from({ length: HOLIDAY_CARD_COUNT }, (_, index) => (
                    <Skeleton key={index} className="h-[74px] w-full rounded-xl" />
                  ))}
                </>
              )}
              {holidaysState !== "loading" && holidays.length === 0 && (
                <p className="py-4 text-center text-[13px] text-[#465149] sm:col-span-2">
                  {getHolidayMessage(holidaysState)}
                </p>
              )}
              {cardHolidays.map((holiday) => (
                <div
                  key={holiday.value}
                  className="flex items-center gap-3 rounded-xl border border-[#E6DED9] bg-[#FBF8F5] p-3.5 transition hover:-translate-y-0.5 hover:shadow-sm"
                >
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-[#F5E9E3] text-[#6B2D1A]">
                    <span className="text-[10px] font-bold uppercase">{holiday.month}</span>
                    <span className="text-base font-bold">{holiday.date}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#17251B] first-letter:uppercase">{holiday.name}</p>
                    <p className="mt-1 text-[12px] font-medium text-[#465149]">
                      {holiday.day}
                      {!holiday.isUpcoming && " · Completed"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>


          {/* QUICK ACTIONS */}
          <section className="overflow-hidden rounded-2xl border border-[#DCE4DC] bg-white shadow-[0_3px_12px_rgba(40,92,50,0.035)]">

            <div className="border-b border-[#E5EAE5] bg-[#F7F9F6] px-5 py-4">
              <h2 className="text-sm font-bold text-[#17251B]">Quick Actions</h2>
              <p className="mt-0.5 text-[12px] text-[#465149]">Common HR operations</p>
            </div>
            <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2">
              <QuickAction compact icon={<FiDollarSign size={16} />} title="Review Payroll" description="Review payroll-ready employees" type="green" onClick={() => openDrawer("payroll")} />
              <QuickAction compact icon={<FiCalendar size={16} />} title="Holiday Calendar" description="Review upcoming company holidays" type="brown" onClick={() => openDrawer("holidays")} />
              <QuickAction compact icon={<FiFileText size={16} />} title="Leave Requests" description="Review employee leave requests" type="brown" onClick={() => openDrawer("leaveRequests")} />
              <QuickAction
                compact
                icon={<FiCalendar size={16} />}
                title="Leave Management"
                description="Manage leave, balances and history"
                type="green"
                onClick={() => navigate("/hr-dashboard/leave-management")}
              />
            </div>
          </section>

        </div>
        {/* =================================================
            MONTHLY FINALIZATION
            ================================================= */}

        <div className="rounded-2xl border border-[#CFE0CD] bg-[#EAF3E7] px-4 py-3.5">

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#4D8B4F] text-white shadow-sm">
                <FiCheckCircle size={15} />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs font-bold text-[#285C32]">Monthly Finalization</h2>
                  <span className="rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-bold text-[#35733C]">
                    {summary ? `${currentMonth.completion}% complete` : placeholder}
                  </span>
                </div>
                <p className="mt-1 truncate text-[12px] text-[#465149]">
                  {currentMonth.label} manager-finalized information is available to HR for downstream HR and payroll activities.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openDrawer("month")}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#4D8B4F] bg-[#4D8B4F] px-3.5 py-2 text-[12px] font-bold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#3D713F] hover:shadow-md"
            >
              View details
              <FiChevronRight size={13} />
            </button>

          </div>
        </div>

      </main>
      )}

      {/* =================================================
          DRAWER
          ================================================= */}

      {drawer && (
        <DashboardDrawer
          type={drawer}
          closeDrawer={closeDrawer}
          holidays={holidays}
          holidaysState={holidaysState}
          items={drawerItems}
          itemsState={isLeaveDrawer ? leaveState : summaryState}
          acceptLeave={acceptLeave}
          acceptingId={acceptingId}
          currentMonth={currentMonth}
        />
      )}

    </div>
  );
};


const Skeleton = ({ className = "" }) => (
  <span
    className={`block animate-pulse bg-[#E3E9E2] ${
      className.includes("rounded") ? "" : "rounded-md"
    } ${className}`}
  />
);

// Scales with the text it stands in for.
const ValueSkeleton = () => (
  <span className="inline-block h-[0.9em] w-[1.6em] animate-pulse rounded-md bg-[#17251B]/10 align-middle" />
);

// Follows the columns of the Finalization Activity table.
const EmployeeRowsSkeleton = () =>
  Array.from({ length: PAGE_SIZE }, (_, index) => (
    <div
      key={index}
      className="grid grid-cols-1 items-center border-b border-[#EDF0ED] px-4 py-4 last:border-b-0 sm:grid-cols-[minmax(270px,1fr)_120px_135px_150px_42px] sm:px-5"
    >
      <div className="flex items-center gap-3.5">
        <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-2.5 w-20" />
        </div>
      </div>
      {["w-16", "w-14", "w-20"].map((width, column) => (
        <div key={column} className="hidden space-y-2 sm:block">
          <Skeleton className="h-2 w-10" />
          <Skeleton className={`h-3.5 ${width}`} />
        </div>
      ))}
      <Skeleton className="hidden h-8 w-8 rounded-lg sm:block" />
    </div>
  ));

const RowSkeleton = ({ count, className }) =>
  Array.from({ length: count }, (_, index) => (
    <div key={index} className={`flex items-center gap-3.5 ${className}`}>
      <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="h-2.5 w-20" />
      </div>
      <Skeleton className="h-4 w-20" />
    </div>
  ));

const SkeletonTitle = () => (
  <div className="flex items-center gap-2.5 border-b border-[#E5EAE5] bg-[#F7F9F6] px-5 py-4">
    <Skeleton className="h-9 w-9 rounded-lg" />
    <div className="space-y-2">
      <Skeleton className="h-3.5 w-36" />
      <Skeleton className="h-2.5 w-28" />
    </div>
  </div>
);

// First load only. Matches the dashboard layout so nothing moves
// when the data arrives.
const DashboardSkeleton = () => (
  <main
    role="status"
    aria-label="Loading HR dashboard"
    className="mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8"
  >
    {/* HEADER */}
    <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
      <div>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-2 h-8 w-52 sm:h-9" />
        <Skeleton className="mt-1 h-5 w-72 sm:w-96" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="h-10 w-[210px] rounded-lg" />
        <Skeleton className="h-10 w-[205px] rounded-lg" />
      </div>
    </div>

    {/* CARDS */}
    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {Array.from({ length: 5 }, (_, index) => (
        <div
          key={index}
          className="flex min-h-[142px] flex-col justify-between rounded-[16px] border border-[#DDE4DE] bg-[#FAFCFA] px-4 py-3.5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-3 h-7 w-14" />
              <Skeleton className="mt-3 h-2.5 w-28" />
            </div>
            <Skeleton className="h-10 w-10 shrink-0 rounded-[11px]" />
          </div>
          <Skeleton className="h-2.5 w-24" />
        </div>
      ))}
    </div>

    {/* FINALIZATION ACTIVITY */}
    <section className="mb-5 overflow-hidden rounded-[22px] border border-[#DDE4DE] bg-white">
      <div className="flex flex-col gap-5 border-b border-[#E9EDE9] px-5 py-5 sm:px-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3.5">
          <Skeleton className="h-10 w-10 shrink-0 rounded-[13px]" />
          <div className="space-y-2 pt-1">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-56" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Skeleton className="h-[43px] w-[140px] rounded-[11px]" />
          <Skeleton className="h-[61px] w-[90px] rounded-[11px]" />
          <Skeleton className="h-[43px] w-[86px] rounded-[11px]" />
        </div>
      </div>
      <div className="border-t border-[#EDF1ED] px-5 py-6 sm:px-7">
        <div className="overflow-hidden rounded-[16px] border border-[#DEE5DE]">
          <div className="hidden h-[42px] border-b border-[#E7ECE7] bg-[#F8FAF8] sm:block" />
          <EmployeeRowsSkeleton />
        </div>
        <div className="mt-3 flex h-8 items-center justify-between">
          <Skeleton className="h-2.5 w-32" />
          <Skeleton className="h-8 w-32 rounded-lg" />
        </div>
      </div>
    </section>

    {/* HOLIDAYS AND QUICK ACTIONS */}
    <div className="mb-5 grid grid-cols-1 gap-5 xl:grid-cols-2">
      {["holidays", "actions"].map((name) => (
        <section
          key={name}
          className="overflow-hidden rounded-2xl border border-[#DCE4DC] bg-white"
        >
          <SkeletonTitle />
          <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-[74px] w-full rounded-xl" />
            ))}
          </div>
        </section>
      ))}
    </div>

    {/* MONTHLY FINALIZATION */}
    <div className="flex h-[66px] items-center justify-between rounded-2xl border border-[#DDE4DE] bg-[#FAFCFA] px-4">
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-xl" />
        <div className="space-y-2">
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-2.5 w-40 sm:w-80" />
        </div>
      </div>
      <Skeleton className="h-8 w-24 rounded-lg" />
    </div>
  </main>
);

const getHolidayMessage = (state) => {
  if (state === "error") return "Holidays could not be loaded";
  return "No public holidays added this year";
};


/* =========================================================
   FINALIZATION RING
   ========================================================= */

const FinalizationRing = ({ percentage }) => {
  const radius = 21;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (circumference * percentage) / 100;

  return (
    <div className="relative flex h-14 w-14 items-center justify-center">
      <svg
        viewBox="0 0 52 52"
        className="h-14 w-14 -rotate-90"
        aria-label={`${percentage}% finalized`}
      >
        <circle
          cx="26"
          cy="26"
          r={radius}
          fill="none"
          stroke="#C9DDC8"
          strokeWidth="5"
        />
        <circle
          cx="26"
          cy="26"
          r={radius}
          fill="none"
          stroke="#4D8B4F"
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700"
        />
      </svg>

      <span className="absolute text-[13px] font-bold text-[#285C32]">
        {percentage}%
      </span>
    </div>
  );
};


/* =========================================================
   KPI CARD
   ========================================================= */

const KpiCard = ({
  title,
  value,
  description,
  icon,
  iconBg,
  cardBg,
  border,
  valueColor,
  bottom,
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`group relative flex min-h-[142px] w-full flex-col justify-between overflow-hidden rounded-[16px] border ${border} ${cardBg} px-4 py-3.5 text-left transition-all duration-200 ${onClick ? "cursor-pointer hover:-translate-y-[2px] hover:shadow-[0_8px_24px_rgba(23,37,27,0.07)] focus:outline-none focus:ring-2 focus:ring-[#4D8B4F]/10" : "cursor-default"}`}
    >
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold leading-5 text-[#465149]">
            {title}
          </p>

          <div className={`mt-2 text-[27px] font-bold leading-none tracking-tight ${valueColor}`}>
            {value}
          </div>

          <p className="mt-2 whitespace-nowrap text-[12px] leading-4 text-[#465149]">
            {description}
          </p>
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px] ${iconBg} text-white shadow-sm transition-transform duration-200 group-hover:scale-105`}
        >
          {icon}
        </div>
      </div>

      <div className="relative mt-3 pt-1">
        {bottom}
      </div>
    </button>
  );
};

/* =========================================================
   QUICK ACTION
   ========================================================= */

const QuickAction = ({
  icon,
  title,
  description,
  type,
  onClick,
  compact = false,
}) => {
  const green = type === "green";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group flex w-full items-center ${compact ? "gap-3 px-4 py-4" : "gap-4 px-6 py-4"
        } text-left transition-all duration-200 ${green
          ? "hover:bg-[#F6FAF5]"
          : "hover:bg-[#FFF9F5]"
        } focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#4D8B4F]/10`}
    >
      <div
        className={`flex shrink-0 items-center justify-center ${compact ? "h-9 w-9 rounded-lg" : "h-10 w-10 rounded-xl"
          } ${green
            ? "bg-[#E8F2E5] text-[#35733C]"
            : "bg-[#F5E9E3] text-[#6B2D1A]"
          }`}
      >
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className={`${compact ? "text-[14px]" : "text-sm"} font-semibold text-[#17251B]`}>
          {title}
        </p>

        <p className={`${compact ? "mt-1 text-[12px]" : "mt-1 text-xs"} leading-4 text-[#465149]`}>
          {description}
        </p>
      </div>

      <FiChevronRight
        size={compact ? 15 : 17}
        className="shrink-0 text-[#465149] transition group-hover:translate-x-1"
      />
    </button>
  );
};


/* =========================================================
   PAYROLL STAT
   ========================================================= */

const PayrollStat = ({
  title,
  value,
  description,
  icon,
  valueColor,
  iconBg,
  iconColor,
  border,
  onClick,
  compact = false,
}) => {
  return (
    <div
      className={`${compact ? "min-h-[138px] p-4" : "p-6"} ${border
          ? compact
            ? "border-l border-[#E8DCD5]"
            : "border-t border-[#E8E1DC] md:border-l md:border-t-0"
          : ""
        }`}
    >
      <div className="flex items-start justify-between gap-2">

        <div className="min-w-0">
          <p className={`${compact ? "text-[13px]" : "text-xs"} font-medium text-[#465149]`}>
            {title}
          </p>

          <div className={`${compact ? "mt-2" : "mt-3"} flex items-end gap-1.5`}>
            <span className={`${compact ? "text-2xl" : "text-3xl"} font-bold ${valueColor}`}>
              {value}
            </span>

            <span className={`${compact ? "mb-0.5 text-[12px]" : "mb-1 text-xs"} text-[#465149]`}>
              {description}
            </span>
          </div>

          <button
            type="button"
            onClick={onClick}
            className={`inline-flex items-center gap-1.5 ${compact ? "mt-2 px-2.5 py-1.5 text-[12px]" : "mt-3 px-3 py-1.5 text-xs"} rounded-lg border border-[#DCE4DC] bg-white font-bold ${valueColor} shadow-sm transition-all duration-200 hover:border-[#C6D3C6] hover:bg-[#F7F9F6] focus:outline-none focus:ring-2 focus:ring-[#4D8B4F]/10`}
          >
            View details
            <FiChevronRight size={12} />
          </button>
        </div>

        <div
          className={`flex shrink-0 items-center justify-center ${compact ? "h-9 w-9 rounded-lg" : "h-11 w-11 rounded-xl"
            } ${iconBg} ${iconColor}`}
        >
          {icon}
        </div>

      </div>
    </div>
  );
};


/* =========================================================
   AVATAR
   ========================================================= */

const Avatar = ({ name }) => {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8F2E5] text-xs font-bold text-[#35733C]">
      {name.charAt(0).toUpperCase()}
    </div>
  );
};


/* =========================================================
   DASHBOARD DRAWER
   ========================================================= */

const DashboardDrawer = ({
  type,
  closeDrawer,
  holidays,
  holidaysState,
  items,
  itemsState,
  acceptLeave,
  acceptingId,
  currentMonth,
}) => {
  const listDrawer = type === "leaveRequests" || Boolean(DRAWER_STATUS[type]);
  const ready = itemsState === "ready";

  // Monthly details are derived from the month's finalized records.
  const totalHours = Number(
    items.reduce((total, item) => total + (item.hours || 0), 0).toFixed(2)
  );
  const finalizedBy = [
    ...new Set(items.map((item) => item.finalizedBy).filter(Boolean)),
  ].join(", ");
  const lastFinalizedAt = items
    .map((item) => item.finalizedAt)
    .filter(Boolean)
    .sort()
    .at(-1);

  const drawerInfo = {
    employees: {
      title: "Total Employees",
      subtitle: "Current company workforce",
      icon: <FiUsers size={20} />,
      iconBg: "bg-[#E8F2E5]",
      iconColor: "text-[#35733C]",
    },

    leaveRequests: {
      title: "Leave Requests",
      subtitle: "Review and accept employee leave requests",
      icon: <FiFileText size={20} />,
      iconBg: "bg-[#F5E9E3]",
      iconColor: "text-[#6B2D1A]",
    },

    pending: {
      title: "Pending Finalization",
      subtitle: "Timesheets awaiting manager finalization",
      icon: <FiClock size={20} />,
      iconBg: "bg-[#FFF1E6]",
      iconColor: "text-[#8A3D20]",
    },

    finalized: {
      title: "Finalized Timesheets",
      subtitle: "Manager-finalized employee timesheets",
      icon: <FiCheckCircle size={20} />,
      iconBg: "bg-[#E8F2E5]",
      iconColor: "text-[#35733C]",
    },

    holidays: {
      title: "Holiday Calendar",
      subtitle: "Company holidays this year",
      icon: <FiCalendar size={20} />,
      iconBg: "bg-[#F5E9E3]",
      iconColor: "text-[#6B2D1A]",
    },

    payroll: {
      title: "Payroll",
      subtitle: `${currentMonth.label} payroll readiness`,
      icon: <FiDollarSign size={20} />,
      iconBg: "bg-[#F5E9E3]",
      iconColor: "text-[#6B2D1A]",
    },

    month: {
      title: `${currentMonth.label} Details`,
      subtitle: "Manager-finalized monthly information",
      icon: <FiCalendar size={20} />,
      iconBg: "bg-[#E8F2E5]",
      iconColor: "text-[#35733C]",
    },
  };

  const config = drawerInfo[type];

  return (
    <div className="fixed inset-0 z-[100]">

      {/* BACKDROP */}

      <button
        type="button"
        aria-label="Close"
        onClick={closeDrawer}
        className="absolute inset-0 bg-[#17251B]/30 backdrop-blur-[2px]"
      />


      {/* DRAWER */}

      <aside className="absolute right-0 top-0 flex h-full w-full max-w-[520px] flex-col bg-[#F7F9F6] shadow-2xl">

        {/* HEADER */}

        <div className="flex items-center justify-between border-b border-[#DCE4DC] bg-white px-6 py-5">

          <div className="flex items-center gap-3">

            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl ${config.iconBg} ${config.iconColor}`}
            >
              {config.icon}
            </div>

            <div>

              <h2 className="text-base font-bold text-[#17251B]">
                {config.title}
              </h2>

              <p className="mt-1 text-xs text-[#465149]">
                {config.subtitle}
              </p>

            </div>

          </div>


          <button
            type="button"
            onClick={closeDrawer}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE4DC] bg-white text-[#465149] shadow-sm transition-all duration-200 hover:border-[#C8D2C8] hover:bg-[#F7F9F6] focus:outline-none focus:ring-2 focus:ring-[#4D8B4F]/10"
          >
            <FiX size={18} />
          </button>

        </div>


        {/* BODY */}

        <div className="flex-1 overflow-y-auto p-5">

          {listDrawer && (itemsState === "error" || (ready && items.length === 0 && type !== "month")) && (
            <p className="mb-4 flex items-center justify-center gap-2 text-xs text-[#465149]" role="status">
              {itemsState === "error"
                ? "Records could not be loaded"
                : "No records found"}
            </p>
          )}

          {/* =================================================
              EMPLOYEES
              ================================================= */}

          {type === "employees" && (
            <div className="space-y-3">

              <div className="rounded-xl border border-[#D5E4D2] bg-[#E8F2E5] p-5">

                <p className="text-xs text-[#465149]">
                  Total workforce
                </p>

                <p className="mt-1 text-3xl font-bold text-[#285C32]">
                  {currentMonth.totalEmployees}
                </p>

              </div>

              {items.map((employee) => (

                <div
                  key={employee.id}
                  className="rounded-xl border border-[#DEE4DE] bg-white p-4"
                >

                  <div className="flex items-center gap-3">

                    <Avatar name={employee.name} />

                    <div className="min-w-0 flex-1">

                      <p className="text-sm font-bold text-[#17251B]">
                        {employee.name}
                      </p>

                      <p className="mt-0.5 text-[12px] text-[#465149]">
                        {employee.code} • {employee.department}
                      </p>

                    </div>

                  </div>

                </div>

              ))}

            </div>
          )}


          {/* =================================================
              LEAVE REQUESTS
              ================================================= */}

          {type === "leaveRequests" && (
            <div className="space-y-4">

              <div className="rounded-xl border border-[#E7D7CF] bg-[#F5E9E3] p-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-[#5A463B]">Pending leave requests</p>
                    <p className="mt-1 text-3xl font-bold text-[#6B2D1A]">
                      {ready
                        ? items.filter((request) => request.status === "Pending").length
                        : currentMonth.leaveApproval}
                    </p>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#6B2D1A]">
                    <FiFileText size={20} />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                {items.map((request) => (
                  <div key={request.id} className="rounded-xl border border-[#DCE4DC] bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Avatar name={request.name} />
                        <div>
                          <p className="text-sm font-bold text-[#17251B]">{request.name}</p>
                          <p className="mt-0.5 text-[12px] text-[#465149]">
                            {request.code} • {request.department}
                          </p>
                        </div>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${request.status === "Approved"
                          ? "bg-[#E8F2E5] text-[#35733C]"
                          : "bg-[#FFF1E6] text-[#8A3D20]"
                        }`}>
                        {request.status}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <div className="rounded-lg bg-[#F7F9F6] p-3">
                        <p className="text-[12px] text-[#465149]">Leave Type</p>
                        <p className="mt-1 text-xs font-semibold text-[#36433A]">{request.leaveType}</p>
                      </div>
                      <div className="rounded-lg bg-[#F7F9F6] p-3">
                        <p className="text-[12px] text-[#465149]">Duration</p>
                        <p className="mt-1 text-xs font-semibold text-[#36433A]">
                          {request.days} day{request.days > 1 ? "s" : ""}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 rounded-lg bg-[#FBFCFA] p-3">
                      <p className="text-[12px] text-[#465149]">Leave Period</p>
                      <p className="mt-1 text-xs font-semibold text-[#36433A]">
                        {request.from} → {request.to}
                      </p>
                    </div>

                    {request.status === "Pending" ? (
                      <button
                        type="button"
                        disabled={acceptingId !== null}
                        onClick={() => acceptLeave(request.id)}
                        className="disabled:cursor-not-allowed disabled:opacity-60 mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[#4D8B4F] py-2.5 text-xs font-bold text-white transition hover:bg-[#3D713F]"
                      >
                        <FiCheckCircle size={14} />
                        {acceptingId === request.id ? "Accepting..." : "Accept Leave"}
                      </button>
                    ) : (
                      <div className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-[#E8F2E5] py-2.5 text-xs font-bold text-[#35733C]">
                        <FiCheckCircle size={14} />
                        Leave Approved
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}


          {/* =================================================
              PENDING FINALIZATION
              ================================================= */}

          {type === "pending" && (
            <div className="space-y-4">

              <div className="rounded-xl border border-[#E9D8CA] bg-[#FFF1E6] p-5">

                <p className="text-xs text-[#5A463B]">
                  Awaiting manager finalization
                </p>

                <p className="mt-1 text-3xl font-bold text-[#8A3D20]">
                  {currentMonth.pendingFinalization}
                </p>

                <p className="mt-2 text-[13px] leading-5 text-[#5A463B]">
                  These timesheets remain in the manager workflow.
                  HR does not review or edit them from this dashboard.
                </p>

              </div>


              {items.map((employee) => (

                <div
                  key={employee.id}
                  className="rounded-xl border border-[#E3D9D2] bg-white p-4"
                >

                  <div className="flex items-center justify-between gap-3">

                    <div className="flex items-center gap-3">

                      <Avatar name={employee.name} />

                      <div>

                        <p className="text-sm font-bold text-[#17251B]">
                          {employee.name}
                        </p>

                        <p className="mt-0.5 text-[12px] text-[#465149]">
                          {employee.code} • {employee.department}
                        </p>

                      </div>

                    </div>

                    <span className="rounded-full bg-[#FFF1E6] px-2.5 py-1 text-[12px] font-bold text-[#8A3D20]">
                      Awaiting Manager
                    </span>

                  </div>


                  <div className="mt-4 flex items-center justify-between rounded-lg bg-[#FBF7F4] p-3">

                    <span className="text-xs text-[#465149]">
                      Days worked
                    </span>

                    <span className="text-xs font-bold text-[#6B2D1A]">
                      {employee.daysWorked} / {employee.workingDays}
                    </span>

                  </div>

                </div>

              ))}

            </div>
          )}


          {/* =================================================
              FINALIZED
              ================================================= */}

          {type === "finalized" && (
            <div className="space-y-3">

              <div className="rounded-xl border border-[#D1E3CF] bg-[#E8F2E5] p-5">

                <div className="flex items-center justify-between">

                  <div>

                    <p className="text-xs text-[#465149]">
                      {currentMonth.label}
                    </p>

                    <p className="mt-1 text-3xl font-bold text-[#285C32]">
                      {currentMonth.finalizedEmployees}
                      <span className="text-lg font-medium text-[#465149]">
                        {" "}
                        / {currentMonth.finalizedTotal}
                      </span>
                    </p>

                  </div>

                  <FiCheckCircle
                    size={28}
                    className="text-[#35733C]"
                  />

                </div>

                <div className="mt-4 h-2 overflow-hidden rounded-full bg-white">

                  <div
                    className="h-full rounded-full bg-[#4D8B4F]"
                    style={{
                      width: `${currentMonth.completion}%`,
                    }}
                  />

                </div>

              </div>


              {items.map((employee) => (

                <div
                  key={employee.id}
                  className="rounded-xl border border-[#DEE4DE] bg-white p-4"
                >

                  <div className="flex items-center justify-between gap-3">

                    <div className="flex items-center gap-3">

                      <Avatar name={employee.name} />

                      <div>

                        <p className="text-sm font-bold text-[#17251B]">
                          {employee.name}
                        </p>

                        <p className="mt-0.5 text-[12px] text-[#465149]">
                          {employee.code} • {employee.department}
                        </p>

                      </div>

                    </div>


                    <span className="rounded-full bg-[#E8F2E5] px-2.5 py-1 text-[12px] font-bold text-[#35733C]">
                      Finalized
                    </span>

                  </div>


                  <div className="mt-4 grid grid-cols-2 gap-2">

                    <div className="rounded-lg bg-[#F7F9F6] p-3">

                      <p className="text-[12px] text-[#465149]">
                        Finalized On
                      </p>

                      <p className="mt-1 text-xs font-semibold text-[#36433A]">
                        {employee.finalizedOn}
                      </p>

                    </div>


                    <div className="rounded-lg bg-[#F7F9F6] p-3">

                      <p className="text-[12px] text-[#465149]">
                        Hours
                      </p>

                      <p className="mt-1 text-xs font-semibold text-[#36433A]">
                        {employee.hours}h
                      </p>

                    </div>

                  </div>

                  <p className="mt-3 text-[12px] text-[#465149]">
                    Finalized by {employee.finalizedBy || "-"}
                  </p>

                </div>

              ))}

            </div>
          )}


          {/* =================================================
              HOLIDAYS
              ================================================= */}

          {type === "holidays" && (
            <div className="space-y-3">

              {holidaysState === "loading" && (
                <Skeleton className="h-[106px] w-full rounded-xl" />
              )}

              {holidaysState !== "loading" && holidays.length === 0 && (
                <p className="text-center text-xs text-[#465149]">
                  {getHolidayMessage(holidaysState)}
                </p>
              )}

              {holidays.map((holiday) => (

                <div
                  key={holiday.value}
                  className="flex items-center gap-4 rounded-xl border border-[#E4D8D1] bg-white p-5"
                >

                  <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-[#F5E9E3] text-[#6B2D1A]">

                    <span className="text-[12px] font-bold">
                      {holiday.month}
                    </span>

                    <span className="text-xl font-bold">
                      {holiday.date}
                    </span>

                  </div>

                  <div>

                    <p className="font-bold text-[#17251B] first-letter:uppercase">
                      {holiday.name}
                    </p>

                    <p className="mt-1 text-xs text-[#465149]">
                      {holiday.day} · {holiday.isUpcoming ? "Upcoming" : "Completed"}
                    </p>

                  </div>

                </div>

              ))}

            </div>
          )}


          {/* =================================================
              PAYROLL
              ================================================= */}

          {type === "payroll" && (
            <div className="space-y-4">

              <div className="rounded-xl border border-[#E4D8D1] bg-[#FBF6F2] p-5">

                <p className="text-xs text-[#5A463B]">
                  Payroll status
                </p>

                <p className="mt-2 text-3xl font-bold text-[#6B2D1A]">
                  {currentMonth.finalizedEmployees > 0 ? "Ready" : "Not ready"}
                </p>

                <p className="mt-1 text-xs text-[#5A463B]">
                  {currentMonth.finalizedEmployees > 0
                    ? "Finalized timesheets are available for payroll processing."
                    : "No finalized timesheets are available for payroll processing yet."}
                </p>

              </div>


              <div className="grid grid-cols-2 gap-3">

                <PayrollMini
                  label="Pending"
                  value={currentMonth.pendingFinalization}
                  type="brown"
                />

                <PayrollMini
                  label="Ready"
                  value={currentMonth.finalizedEmployees}
                  type="green"
                />

                <PayrollMini
                  label="Awaiting approval"
                  value={currentMonth.payrollApproval}
                  type="green"
                />

                <PayrollMini
                  label="Period"
                  value={currentMonth.label.split(" ")[0].slice(0, 3).toUpperCase()}
                  type="brown"
                />

              </div>


              <button
                type="button"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6B2D1A] py-3 text-xs font-bold text-white"
              >
                Open Payroll
                <FiArrowUpRight size={15} />
              </button>

            </div>
          )}


          {/* =================================================
              MONTH DETAILS
              ================================================= */}

          {type === "month" && (
            <div className="space-y-4">

              <div className="rounded-2xl border border-[#D1E3CF] bg-[#E8F2E5] p-5">

                <div className="flex items-center gap-3">

                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#35733C]">
                    <FiCalendar size={20} />
                  </div>

                  <div>

                    <p className="text-xs text-[#465149]">
                      Manager-finalized month
                    </p>

                    <p className="mt-1 text-lg font-bold text-[#285C32]">
                      {currentMonth.label}
                    </p>

                  </div>

                </div>

              </div>


              <div className="grid grid-cols-2 gap-3">

                <div className="rounded-xl border border-[#DCE4DC] bg-white p-4">

                  <p className="text-[12px] uppercase tracking-wider text-[#465149]">
                    Employees
                  </p>

                  <p className="mt-1 text-2xl font-bold text-[#17251B]">
                    {currentMonth.totalEmployees}
                  </p>

                </div>


                <div className="rounded-xl border border-[#DCE4DC] bg-white p-4">

                  <p className="text-[12px] uppercase tracking-wider text-[#465149]">
                    Completion
                  </p>

                  <p className="mt-1 text-2xl font-bold text-[#35733C]">
                    {currentMonth.completion}%
                  </p>

                </div>


                <div className="rounded-xl border border-[#DCE4DC] bg-white p-4">

                  <p className="text-[12px] uppercase tracking-wider text-[#465149]">
                    Finalized
                  </p>

                  <p className="mt-1 text-2xl font-bold text-[#285C32]">
                    {currentMonth.finalizedEmployees}
                  </p>

                </div>


                <div className="rounded-xl border border-[#DCE4DC] bg-white p-4">

                  <p className="text-[12px] uppercase tracking-wider text-[#465149]">
                    Total Hours
                  </p>

                  <p className="mt-1 text-2xl font-bold text-[#17251B]">
                    {ready ? totalHours.toLocaleString("en-US") : "–"}
                  </p>

                </div>

              </div>


              <div className="rounded-xl border border-[#CFE0CD] bg-[#EAF3E7] p-4">

                <p className="text-xs font-semibold text-[#285C32]">
                  Finalization information
                </p>

                <div className="mt-3 space-y-2 text-[13px] text-[#465149]">

                  <div className="flex justify-between gap-3">
                    <span>Finalized by</span>
                    <span className="font-semibold">
                      {finalizedBy || "-"}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3">
                    <span>Last finalized on</span>
                    <span className="font-semibold">
                      {formatDate(lastFinalizedAt)}
                    </span>
                  </div>

                </div>

              </div>

            </div>
          )}

          {listDrawer && itemsState === "loading" && (
            <div className="mt-4 space-y-3" role="status" aria-label="Loading records">
              <RowSkeleton
                count={4}
                className="rounded-xl border border-[#DEE4DE] bg-white p-4"
              />
            </div>
          )}

        </div>


        {/* FOOTER */}

        <div className="border-t border-[#DCE4DC] bg-white p-4">

          <button
            type="button"
            onClick={closeDrawer}
            className="inline-flex w-full items-center justify-center rounded-lg border border-[#D3DAD3] bg-white py-2.5 text-xs font-bold text-[#46534A] shadow-sm transition-all duration-200 hover:border-[#BFCABF] hover:bg-[#F7F9F6] focus:outline-none focus:ring-2 focus:ring-[#4D8B4F]/10"
          >
            Close
          </button>

        </div>

      </aside>

    </div>
  );
};


/* =========================================================
   PAYROLL MINI
   ========================================================= */

const PayrollMini = ({
  label,
  value,
  type,
}) => {
  const green = type === "green";

  return (
    <div
      className={`rounded-xl p-4 ${green
          ? "bg-[#E8F2E5]"
          : "bg-[#F5E9E3]"
        }`}
    >

      <p className="text-[12px] font-medium text-[#465149]">
        {label}
      </p>

      <p
        className={`mt-2 text-2xl font-bold ${green
            ? "text-[#35733C]"
            : "text-[#6B2D1A]"
          }`}
      >
        {value}
      </p>

    </div>
  );
};
export default HRDashboard;
