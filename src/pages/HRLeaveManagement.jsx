import { useCallback, useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  Search,
  ChevronLeft,
  ChevronRight,
  Clock3,
  CheckCircle2,
  Users,
  FileText,
  Eye,
  X,
  CalendarCheck2,
  History,
  SlidersHorizontal,
  AlertTriangle,
  BriefcaseBusiness,
  ArrowRight,
  CircleCheck,
  CircleX,
  PartyPopper,
} from "lucide-react";
import { FiLoader } from "react-icons/fi";
import api from "../api/axios";
import ApiErrorModal from "../container/ApiErrorModal";
import { getApiErrorMessage } from "../utils/apiErrorHandler";
import { Dropdown } from "./HRDashboardPage";

const STATUS_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
];

const LEAVE_TYPE_OPTIONS = [
  { value: "all", label: "All Leave Types" },
  { value: "one_day", label: "One Day" },
  { value: "multiple_days", label: "Multiple Days" },
];

const PAGE_SIZES = { requests: 10, balances: 12, history: 10 };
const FETCH_PAGE_SIZE = 100;
const VISIBLE_LEAVES_PER_DAY = 3;

const HISTORY_FILTER_LABELS = {
  approvedThisMonth: "Approved this month",
  onLeaveToday: "On leave today",
};

const TAB_ERROR_TITLES = {
  requests: "Unable to Load Leave Requests",
  balances: "Unable to Load Leave Balances",
  calendar: "Unable to Load Team Calendar",
  history: "Unable to Load Leave History",
};

const toDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;

// Prefer the backend's explanation, then fall back to the shared messages.
const getLeaveErrorMessage = (error, fallbackMessage) => {
  const detail = error?.response?.data?.detail;

  if (error?.response?.status < 500 && typeof detail === "string" && detail) {
    return detail;
  }

  return getApiErrorMessage(error, fallbackMessage);
};

const formatStatus = (status) =>
  status ? status.charAt(0).toUpperCase() + status.slice(1).toLowerCase() : "-";

// Map a backend leave row to the fields used by this page.
const mapLeave = (row) => ({
  id: row.leave_id,
  employee: row.employee_name,
  employeeId: row.employee_id,
  initials: row.initials,
  department: row.department || "-",
  leaveType: row.leave_type_label || row.leave_type || "-",
  startDate: row.start_date,
  endDate: row.end_date,
  duration: row.duration ?? "-",
  appliedOn: row.applied_on,
  status: formatStatus(row.status),
  reason: row.reason || "-",
  isPaid: row.is_paid,
  decidedBy: row.decided_by,
  decidedOn: row.decided_on,
});

// Map a backend balance row to the fields used by this page.
const mapBalance = (row) => ({
  id: row.employee_id,
  name: row.employee_name,
  initials: row.initials,
  department: row.department || "-",
  entitled: row.entitled,
  used: row.used,
  pending: row.pending,
  available: row.available,
  utilization: row.utilization_percent,
  isLowBalance: row.is_low_balance,
});

// Split loaded rows into pages without another request.
const paginate = (rows, requestedPage, pageSize) => {
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(requestedPage, totalPages);

  return {
    rows: rows.slice((page - 1) * pageSize, page * pageSize),
    pagination: {
      page,
      page_size: pageSize,
      total_items: rows.length,
      total_pages: totalPages,
    },
  };
};

const Skeleton = ({ className = "" }) => (
  <span
    className={`block animate-pulse bg-[#ECE9E3] ${
      className.includes("rounded") ? "" : "rounded-md"
    } ${className}`}
  />
);

const repeat = (count, render) =>
  Array.from({ length: count }, (_, index) => render(index));

// Placeholders with the same shape as the content being loaded.
const rowsSkeleton = (
  <div className="divide-y divide-[#EEEAE4]">
    {repeat(6, (index) => (
      <div key={index} className="px-6 py-4 flex items-center gap-4">
        <Skeleton className="w-10 h-10 shrink-0 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-3 w-24" />
        </div>
        <Skeleton className="hidden sm:block h-3.5 w-40" />
        <Skeleton className="h-7 w-20 rounded-full" />
      </div>
    ))}
  </div>
);

const cardsSkeleton = (
  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 p-6">
    {repeat(6, (index) => (
      <div key={index} className="border border-[#E5E1DA] rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <Skeleton className="w-10 h-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <Skeleton className="mt-6 h-2 w-full" />
        <div className="grid grid-cols-3 gap-3 mt-6">
          {repeat(3, (column) => (
            <Skeleton key={column} className="h-9 w-full" />
          ))}
        </div>
      </div>
    ))}
  </div>
);

const calendarSkeleton = (
  <div className="grid grid-cols-7">
    {repeat(35, (index) => (
      <div
        key={index}
        className="min-h-[110px] border-r border-b border-[#EEEAE4] p-2"
      >
        <Skeleton className="h-4 w-5" />
        {index % 4 === 1 && <Skeleton className="mt-3 h-6 w-full" />}
      </div>
    ))}
  </div>
);

// First load only. Matches the page layout so nothing moves
// when the data arrives.
const pageSkeleton = (
  <div role="status" aria-label="Loading leave management">

    <header className="bg-white border-b border-[#E5E1DA]">
      <div className="px-6 lg:px-8 pt-6 flex items-center justify-between gap-5">
        <div>
          <Skeleton className="h-8 w-60" />
          <Skeleton className="mt-1 h-5 w-72 sm:w-96" />
        </div>
        <Skeleton className="hidden lg:block h-[62px] w-[253px] rounded-xl" />
      </div>
      <div className="px-6 lg:px-8 mt-6 flex items-center gap-2 overflow-hidden">
        {["w-[165px]", "w-[180px]", "w-[148px]", "w-[148px]"].map((width, index) => (
          <div key={index} className={`h-11 shrink-0 px-4 py-3 ${width}`}>
            <Skeleton className="h-5 w-full" />
          </div>
        ))}
      </div>
    </header>

    <main className="p-6 lg:p-8 space-y-7">
      <section>
        <div className="mb-4">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="mt-1 h-5 w-64" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {repeat(4, (index) => (
            <div
              key={index}
              className="h-32 bg-white border border-[#E5E1DA] rounded-2xl p-5 flex items-start justify-between"
            >
              <div>
                <Skeleton className="h-5 w-32" />
                <Skeleton className="mt-3 h-[30px] w-12" />
                <Skeleton className="mt-2 h-4 w-36" />
              </div>
              <Skeleton className="w-11 h-11 rounded-xl" />
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border border-[#E5E1DA] rounded-2xl overflow-hidden">
        <div className="p-6 border-b border-[#ECE8E1] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div>
            <Skeleton className="h-7 w-60" />
            <Skeleton className="mt-1 h-5 w-72 sm:w-80" />
          </div>
          <div className="flex gap-3">
            <Skeleton className="h-[42px] w-64 rounded-xl" />
            <Skeleton className="h-[42px] w-24 rounded-xl" />
          </div>
        </div>
        <div className="h-[49px] bg-[#F8F6F2] border-b border-[#E9E5DE]" />
        {rowsSkeleton}
      </section>
    </main>

  </div>
);

const detailSkeleton = (
  <div className="space-y-5">
    {["h-44", "h-48", "h-28", "h-44"].map((height, index) => (
      <div
        key={index}
        className={`bg-white border border-[#E5E1DA] rounded-2xl p-5 space-y-4 ${height}`}
      >
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-3.5 w-full" />
        <Skeleton className="h-3.5 w-2/3" />
      </div>
    ))}
  </div>
);

const TabMessage = ({ loading, skeleton, title, description }) => loading ? (
  <div role="status" aria-label={title}>{skeleton}</div>
) : (
  <div className="py-16 text-center" role="status">

    <div
      className="
        w-12 h-12
        mx-auto
        rounded-xl
        bg-[#F5F2ED]
        flex items-center justify-center
        text-gray-600
      "
    >
      <FileText size={21} />
    </div>

    <p className="font-medium mt-3">{title}</p>

    {description && (
      <p className="text-sm text-gray-700 mt-1">{description}</p>
    )}

  </div>
);

const Pagination = ({ pagination, disabled, onPageChange }) => {
  if (!pagination || pagination.total_items === 0) return null;

  const { page, page_size, total_items, total_pages } = pagination;
  const first = (page - 1) * page_size + 1;
  const last = Math.min(page * page_size, total_items);
  const buttonClass = `
    inline-flex items-center gap-1
    px-3 py-2
    rounded-lg
    border border-[#DDD9D2]
    text-xs font-medium text-gray-600
    hover:bg-[#F8F6F2]
    disabled:opacity-50 disabled:cursor-not-allowed
  `;

  return (
    <div className="px-6 py-4 border-t border-[#ECE8E1] flex flex-wrap items-center justify-between gap-3">

      <p className="text-xs text-gray-700">
        Showing {first}–{last} of {total_items}
      </p>

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={disabled || page <= 1}
          onClick={() => onPageChange(page - 1)}
          className={buttonClass}
        >
          <ChevronLeft size={14} />
          Previous
        </button>

        <span className="text-xs text-gray-700">
          Page {page} of {total_pages}
        </span>

        <button
          type="button"
          disabled={disabled || page >= total_pages}
          onClick={() => onPageChange(page + 1)}
          className={buttonClass}
        >
          Next
          <ChevronRight size={14} />
        </button>
      </div>

    </div>
  );
};

const HRLeaveManagement = () => {
  const [activeTab, setActiveTab] = useState("requests");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [leaveTypeFilter, setLeaveTypeFilter] = useState("all");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [showFilters, setShowFilters] = useState(false);

  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [pages, setPages] = useState({ requests: 1, balances: 1, history: 1 });
  const [calendarMonth, setCalendarMonth] = useState(() =>
    toDateKey(new Date()).slice(0, 7)
  );

  const [tabData, setTabData] = useState({});
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [apiError, setApiError] = useState(null);

  // Responses kept by endpoint and parameters until a decision changes them.
  const responses = useRef(new Map());

  const [leaveDetail, setLeaveDetail] = useState(null);
  const [detailFailed, setDetailFailed] = useState(false);
  const [detailReload, setDetailReload] = useState(0);
  const [decision, setDecision] = useState("");
  const decisionInProgress = useRef(false);

  const [expandedDay, setExpandedDay] = useState("");
  const [lowBalanceOnly, setLowBalanceOnly] = useState(false);
  const [historyFilter, setHistoryFilter] = useState("");

  const selectedLeaveId = selectedRequest?.id;

  const changePage = (tab, nextPage) =>
    setPages((prev) => ({ ...prev, [tab]: nextPage }));

  // Reuse a loaded, or still loading, response for identical requests.
  const getOnce = useCallback((url, params) => {
    const key = JSON.stringify([url, params]);
    const existing = responses.current.get(key);

    if (existing) return existing;

    const response = api.get(url, { params }).then(({ data }) => data);
    responses.current.set(key, response);

    // Allow a failed request to be retried.
    response.catch(() => {
      if (responses.current.get(key) === response) {
        responses.current.delete(key);
      }
    });

    return response;
  }, []);

  // Load a complete list. Up to 100 records need only one request.
  const getAllPages = useCallback(async (url, params) => {
    const getPage = (page) =>
      getOnce(url, { ...params, page, page_size: FETCH_PAGE_SIZE });

    const first = await getPage(1);
    const items = [...first.items];

    for (let page = 2; page <= first.pagination.total_pages; page += 1) {
      items.push(...(await getPage(page)).items);
    }

    return { ...first, items };
  }, [getOnce]);

  // Wait for typing to pause before searching on the backend.
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const nextSearch = search.trim();

      if (nextSearch !== debouncedSearch) {
        setDebouncedSearch(nextSearch);
        setPages((prev) => ({ ...prev, requests: 1 }));
      }
    }, 400);

    return () => window.clearTimeout(timeoutId);
  }, [search, debouncedSearch]);

  // Load the active tab. Every response also carries the overview cards.
  // Status and page changes reuse the loaded rows.
  useEffect(() => {
    let ignore = false;

    const loadTab = async () => {
      const params = {};

      if (activeTab === "requests") {
        if (debouncedSearch) params.search = debouncedSearch;
        if (leaveTypeFilter !== "all") params.leave_type = leaveTypeFilter;
      }

      try {
        setLoading(true);

        const url = `/hr/leave/${activeTab}`;
        const data =
          activeTab === "calendar"
            ? await getOnce(url, { month: calendarMonth, include_pending: true })
            : await getAllPages(url, params);

        if (ignore) return;

        setOverview(data.overview);
        setTabData((prev) => ({ ...prev, [activeTab]: data }));
      } catch (error) {
        if (ignore) return;

        setTabData((prev) => ({ ...prev, [activeTab]: null }));

        // The shared API client handles expired sessions.
        if (error?.response?.status === 401) return;

        setApiError({
          title: TAB_ERROR_TITLES[activeTab],
          message: getLeaveErrorMessage(
            error,
            "Unable to load leave information. Please try again."
          ),
          onRetry: () => setReload((current) => current + 1),
        });
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadTab();

    return () => {
      ignore = true;
    };
  }, [
    activeTab,
    debouncedSearch,
    leaveTypeFilter,
    calendarMonth,
    reload,
    getOnce,
    getAllPages,
  ]);

  // Load the latest details of the request opened for review.
  useEffect(() => {
    if (!selectedLeaveId) return;

    let ignore = false;

    const loadDetail = async () => {
      try {
        const data = await getOnce(`/hr/leave/requests/${selectedLeaveId}`);

        if (!ignore) setLeaveDetail(data);
      } catch (error) {
        if (ignore || error?.response?.status === 401) return;

        setDetailFailed(true);
        setApiError({
          title: "Unable to Load Leave Request",
          message: getLeaveErrorMessage(
            error,
            "Unable to load the leave request. Please try again."
          ),
          onRetry: () => {
            setDetailFailed(false);
            setDetailReload((current) => current + 1);
          },
        });
      }
    };

    loadDetail();

    return () => {
      ignore = true;
    };
  }, [selectedLeaveId, detailReload, getOnce]);

  const openTab = (tab) => {
    setLowBalanceOnly(false);
    setHistoryFilter("");
    setActiveTab(tab);
  };

  const openPendingRequests = () => {
    setSearch("");
    setLeaveTypeFilter("all");
    setStatusFilter("pending");
    setShowFilters(true);
    changePage("requests", 1);
    openTab("requests");
  };

  // Show the people behind an overview count in the leave history.
  const openHistory = (filter) => {
    changePage("history", 1);
    openTab("history");
    setHistoryFilter(filter);
  };

  // Show who is behind the Balance Alerts count, lowest balance first.
  const openBalanceAlerts = () => {
    changePage("balances", 1);
    openTab("balances");
    setLowBalanceOnly(true);
  };

  const openReview = (leave) => {
    setLeaveDetail(null);
    setDetailFailed(false);
    setSelectedRequest(leave);
  };

  const closeReview = () => {
    if (decisionInProgress.current) return;
    setSelectedRequest(null);
    setLeaveDetail(null);
  };

  const decideLeave = async (leaveId, status) => {
    // The ref blocks a second click before the buttons re-render as disabled.
    if (decisionInProgress.current) return;

    decisionInProgress.current = true;
    setDecision(status);

    try {
      await api.post(`/hr/leave/requests/${leaveId}/decision`, { status });

      // Requests, balances, calendar and history all reflect a decision.
      // Only the open tab reloads now; the others reload when next viewed.
      responses.current.clear();
      setSelectedRequest(null);
      setLeaveDetail(null);
      setReload((current) => current + 1);
    } catch (error) {
      if (error?.response?.status === 401) return;

      // The request may have changed elsewhere, so stop reusing old data.
      responses.current.clear();
      setReload((current) => current + 1);
      setDetailReload((current) => current + 1);

      setApiError({
        title:
          status === "approved"
            ? "Leave Approval Failed"
            : "Leave Rejection Failed",
        message: getLeaveErrorMessage(
          error,
          "Unable to update the leave request. Please try again."
        ),
      });
    } finally {
      decisionInProgress.current = false;
      setDecision("");
    }
  };

  const today = toDateKey(new Date());

  const matchesHistoryFilter = (row) => {
    if (!historyFilter) return true;
    if (row.status.toLowerCase() !== "approved") return false;

    return historyFilter === "onLeaveToday"
      ? row.start_date <= today && row.end_date >= today
      : (row.decided_on || row.start_date || "").startsWith(today.slice(0, 7));
  };

  const requestPage = paginate(
    (tabData.requests?.items || []).filter(
      (row) =>
        statusFilter === "all" || row.status.toLowerCase() === statusFilter
    ),
    pages.requests,
    PAGE_SIZES.requests
  );
  const historyPage = paginate(
    (tabData.history?.items || []).filter(matchesHistoryFilter),
    pages.history,
    PAGE_SIZES.history
  );
  const balanceRows = tabData.balances?.items || [];
  const balancePage = paginate(
    lowBalanceOnly
      ? balanceRows
          .filter((row) => row.is_low_balance)
          .sort((a, b) => a.available - b.available)
      : balanceRows,
    pages.balances,
    PAGE_SIZES.balances
  );

  const leaveRequests = requestPage.rows.map(mapLeave);
  const leaveHistory = historyPage.rows.map(mapLeave);
  const employees = balancePage.rows.map(mapBalance);
  const pendingCount = tabData.requests?.pending_count ?? 0;

  // Monday-first calendar cells, padded to complete weeks.
  const calendarDays = tabData.calendar?.days || [];
  const leadingDays = calendarDays.length
    ? (new Date(`${calendarDays[0].date}T00:00:00`).getDay() + 6) % 7
    : 0;
  const calendarCells = [...Array(leadingDays).fill(null), ...calendarDays];
  while (calendarCells.length % 7) calendarCells.push(null);

  const changeCalendarMonth = (offset) => {
    const [year, month] = calendarMonth.split("-").map(Number);
    setCalendarMonth(
      toDateKey(new Date(year, month - 1 + offset, 1)).slice(0, 7)
    );
  };

  const review = leaveDetail ? mapLeave(leaveDetail.request) : null;
  // The same employee's other leaves, from the history already loaded.
  const otherLeaves =
    review && activeTab === "history"
      ? (tabData.history?.items || [])
          .filter(
            (row) =>
              row.employee_id === review.employeeId &&
              row.leave_id !== review.id
          )
          .map(mapLeave)
      : [];
  const currentBalance = leaveDetail?.balance?.available ?? 0;

  // Only a pending, paid request changes the balance when it is approved.
  const balanceAfter =
    review?.status === "Pending" && review.isPaid !== false
      ? Number((currentBalance - (Number(review.duration) || 0)).toFixed(2))
      : currentBalance;

  const countPlaceholder = loading ? <Skeleton className="h-[30px] w-12" /> : "–";

  // Nothing has been loaded yet, so the whole page is a placeholder.
  const firstLoad = loading && !overview;

  // The open tab, or the selected calendar month, has nothing to show yet.
  const tabLoading =
    loading &&
    (activeTab === "calendar"
      ? tabData.calendar?.month !== calendarMonth
      : !tabData[activeTab]);

  // Keep previous rows visible, but dimmed, while newer ones load.
  const refreshingClass = loading ? "opacity-60 transition-opacity" : "";

  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusStyle = (status) => {
    switch (status) {
      case "Approved":
        return "bg-[#EEF6EB] text-[#39733A] border-[#D6E8D1]";

      case "Rejected":
        return "bg-[#F8F0ED] text-[#8A3E2F] border-[#E8D3CC]";

      default:
        return "bg-[#FBF5E9] text-[#806027] border-[#E9DBBD]";
    }
  };

  const tabs = [
    {
      id: "requests",
      label: "Leave Requests",
      icon: FileText,
      count: pendingCount,
    },
    {
      id: "balances",
      label: "Employee Balances",
      icon: Users,
    },
    {
      id: "calendar",
      label: "Team Calendar",
      icon: CalendarDays,
    },
    {
      id: "history",
      label: "Leave History",
      icon: History,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F3F4F2] text-[#301E0F]">

      {/* Shown over the skeleton while loading, and while saving. */}
      {(tabLoading || decision) && (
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

      {firstLoad ? pageSkeleton : (
      <>

      {/* =========================================================
          HEADER
      ========================================================= */}

      <header className="bg-white border-b border-[#E5E1DA]">

        <div className="px-6 lg:px-8 pt-6">

          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">

            <div>
              <h1 className="text-2xl lg:text-[28px] font-bold tracking-tight">
                Leave Management
              </h1>

              <p className="text-sm text-gray-700 mt-1">
                Manage employee leave requests, balances and attendance
                availability.
              </p>

            </div>

            <div
              className="
                hidden lg:flex
                items-center gap-3
                px-4 py-3
                rounded-xl
                bg-[#F8F6F2]
                border border-[#E8E3DA]
              "
            >
              <div
                className="
                  w-9 h-9
                  rounded-lg
                  bg-[#E8F1E5]
                  text-[#39733A]
                  flex items-center justify-center
                "
              >
                <CalendarDays size={18} />
              </div>

              <div>
                <p className="text-xs text-gray-700">
                  Leave Cycle
                </p>

                <p className="text-sm font-semibold">
                  January — December{" "}
                  {overview?.year ?? new Date().getFullYear()}
                </p>
              </div>
            </div>

          </div>

        </div>


        {/* =======================================================
            TABS
        ======================================================= */}

        <div className="px-6 lg:px-8 mt-6">

          <div className="flex items-center gap-2 overflow-x-auto">

            {tabs.map((tab) => {
              const Icon = tab.icon;

              return (
                <button
                  key={tab.id}
                  onClick={() => openTab(tab.id)}
                  className={`
                    relative
                    flex items-center gap-2
                    px-4 py-3
                    rounded-t-xl
                    text-sm font-medium
                    whitespace-nowrap
                    transition-all
                    ${
                      activeTab === tab.id
                        ? "text-[#2F6F34] bg-[#EEF6EB] font-semibold shadow-[inset_0_-3px_0_#4D8B4F,0_2px_8px_rgba(77,139,79,0.08)]"
                        : "text-gray-700 hover:text-gray-800 hover:bg-[#FAFAF8]"
                    }
                  `}
                >

                  <Icon size={16} />

                  {tab.label}

                  {tab.count !== undefined && tab.count > 0 && (
                    <span
                      className="
                        min-w-[20px] h-5
                        px-1.5
                        rounded-full
                        bg-[#F5EAD4]
                        text-[#806027]
                        flex items-center justify-center
                        text-xs
                        font-bold
                      "
                    >
                      {tab.count}
                    </span>
                  )}

                  {activeTab === tab.id && (
                    <span
                      className="
                        absolute
                        bottom-0
                        left-4 right-4
                        h-[3px]
                        rounded-full
                        bg-[#39733A]
                      "
                    />
                  )}

                </button>
              );
            })}

          </div>

        </div>

      </header>


      {/* =========================================================
          MAIN
      ========================================================= */}

      <main className="p-6 lg:p-8 space-y-7">


        {/* =======================================================
            KPI CARDS
        ======================================================= */}

        <section>

          <div className="flex items-center justify-between mb-4">

            <div>
              <h2 className="text-lg font-semibold">
                Leave Overview
              </h2>

              <p className="text-sm text-gray-700 mt-1">
                A quick view of current leave activity.
              </p>
            </div>

            <span className="hidden sm:flex items-center gap-2 text-xs text-gray-700">
              <span className="w-2 h-2 rounded-full bg-[#4D8B4F]" />
              Updated today
            </span>

          </div>


          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

            {/* Pending */}

            <button
              type="button"
              onClick={openPendingRequests}
              className="
                w-full text-left cursor-pointer
                group
                bg-white
                border border-[#E5E1DA]
                rounded-2xl
                p-5
                shadow-[0_3px_14px_rgba(0,0,0,0.025)]
                hover:shadow-[0_8px_25px_rgba(0,0,0,0.06)]
                transition-all
              "
            >

              <div className="flex items-start justify-between">

                <div>

                  <p className="text-sm text-gray-700">
                    Pending Approval
                  </p>

                  <p className="text-[30px] leading-none font-bold mt-3">
                    {overview?.pending_approval.count ?? countPlaceholder}
                  </p>

                  <p className="text-xs text-[#806027] mt-2">
                    Requests awaiting review
                  </p>

                </div>

                <div
                  className="
                    w-11 h-11
                    rounded-xl
                    bg-[#FBF5E9]
                    text-[#806027]
                    flex items-center justify-center
                    group-hover:scale-105
                    transition
                  "
                >
                  <Clock3 size={20} />
                </div>

              </div>

            </button>


            {/* Approved this month */}

            <button
              type="button"
              onClick={() => openHistory("approvedThisMonth")}
              className="
                w-full text-left cursor-pointer
                group
                bg-white
                border border-[#E5E1DA]
                rounded-2xl
                p-5
                shadow-[0_3px_14px_rgba(0,0,0,0.025)]
                hover:shadow-[0_8px_25px_rgba(0,0,0,0.06)]
                transition-all
              "
            >

              <div className="flex items-start justify-between">

                <div>

                  <p className="text-sm text-gray-700">
                    Approved This Month
                  </p>

                  <p className="text-[30px] leading-none font-bold mt-3">
                    {overview?.approved_this_month.count ?? countPlaceholder}
                  </p>

                  <p className="text-xs text-[#39733A] mt-2">
                    Approved leave requests
                  </p>

                </div>

                <div
                  className="
                    w-11 h-11
                    rounded-xl
                    bg-[#EAF3E7]
                    text-[#39733A]
                    flex items-center justify-center
                    group-hover:scale-105
                    transition
                  "
                >
                  <CheckCircle2 size={20} />
                </div>

              </div>

            </button>


            {/* On Leave Today */}

            <button
              type="button"
              onClick={() => openHistory("onLeaveToday")}
              className="
                w-full text-left cursor-pointer
                group
                bg-white
                border border-[#E5E1DA]
                rounded-2xl
                p-5
                shadow-[0_3px_14px_rgba(0,0,0,0.025)]
                hover:shadow-[0_8px_25px_rgba(0,0,0,0.06)]
                transition-all
              "
            >

              <div className="flex items-start justify-between">

                <div>

                  <p className="text-sm text-gray-700">
                    On Leave Today
                  </p>

                  <p className="text-[30px] leading-none font-bold mt-3">
                    {overview?.on_leave_today.count ?? countPlaceholder}
                  </p>

                  <p className="text-xs text-gray-700 mt-2">
                    Employees away today
                  </p>

                </div>

                <div
                  className="
                    w-11 h-11
                    rounded-xl
                    bg-[#F0ECE6]
                    text-[#6B2D1A]
                    flex items-center justify-center
                    group-hover:scale-105
                    transition
                  "
                >
                  <CalendarCheck2 size={20} />
                </div>

              </div>

            </button>


            {/* Balance alerts */}

            <button
              type="button"
              onClick={openBalanceAlerts}
              className="
                w-full text-left cursor-pointer
                group
                bg-white
                border border-[#E5E1DA]
                rounded-2xl
                p-5
                shadow-[0_3px_14px_rgba(0,0,0,0.025)]
                hover:shadow-[0_8px_25px_rgba(0,0,0,0.06)]
                transition-all
              "
            >

              <div className="flex items-start justify-between">

                <div>

                  <p className="text-sm text-gray-700">
                    Balance Alerts
                  </p>

                  <p className="text-[30px] leading-none font-bold mt-3">
                    {overview?.balance_alerts.count ?? countPlaceholder}
                  </p>

                  <p className="text-xs text-[#8A672B] mt-2">
                    Employees with low balance
                  </p>

                </div>

                <div
                  className="
                    w-11 h-11
                    rounded-xl
                    bg-[#F7F0E3]
                    text-[#8A672B]
                    flex items-center justify-center
                    group-hover:scale-105
                    transition
                  "
                >
                  <AlertTriangle size={20} />
                </div>

              </div>

            </button>

          </div>

        </section>


        {/* =======================================================
            LEAVE REQUESTS
        ======================================================= */}

        {activeTab === "requests" && (

          <section
            className="
              bg-white
              border border-[#E5E1DA]
              rounded-2xl
              overflow-hidden
              shadow-[0_4px_18px_rgba(0,0,0,0.025)]
            "
          >

            <div className="p-6 border-b border-[#ECE8E1]">

              <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">

                <div>

                  <div className="flex items-center gap-3">

                    <h2 className="text-lg font-semibold">
                      Employee Leave Requests
                    </h2>

                    {pendingCount > 0 && (
                      <span
                        className="
                          px-2.5 py-1
                          rounded-full
                          bg-[#FBF5E9]
                          text-[#806027]
                          text-xs
                          font-bold
                        "
                      >
                        {pendingCount} pending
                      </span>
                    )}

                  </div>

                  <p className="text-sm text-gray-700 mt-1">
                    Review and take action on employee leave applications.
                  </p>

                </div>


                <div className="flex flex-col sm:flex-row gap-3">

                  <div className="relative">

                    <Search
                      size={17}
                      className="
                        absolute left-3 top-1/2
                        -translate-y-1/2
                        text-gray-600
                      "
                    />

                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search employee..."
                      className="
                        w-full sm:w-64
                        pl-10 pr-4 py-2.5
                        rounded-xl
                        border border-[#DDD9D2]
                        bg-[#FAFAF8]
                        text-sm
                        outline-none
                        focus:border-[#4D8B4F]
                        focus:ring-2
                        focus:ring-[#4D8B4F]/10
                      "
                    />

                  </div>

                  <button
                    onClick={() => setShowFilters(!showFilters)}
                    className="
                      inline-flex items-center justify-center gap-2
                      px-4 py-2.5
                      rounded-xl
                      border border-[#DDD9D2]
                      text-sm font-medium text-gray-600
                      hover:bg-[#F8F6F2]
                    "
                  >
                    <SlidersHorizontal size={16} />
                    Filters
                  </button>

                </div>

              </div>


              {showFilters && (

                <div
                  className="
                    mt-5
                    p-4
                    rounded-xl
                    bg-[#F8F6F2]
                    border border-[#E8E3DA]
                    flex flex-wrap
                    gap-3
                  "
                >

                  <Dropdown
                    label="Status"
                    value={statusFilter}
                    options={STATUS_OPTIONS}
                    onChange={(status) => {
                      setStatusFilter(status);
                      changePage("requests", 1);
                    }}
                    className="h-[42px] min-w-[150px] rounded-lg border-[#DDD9D2] text-sm"
                  />

                  <Dropdown
                    label="Leave type"
                    value={leaveTypeFilter}
                    options={LEAVE_TYPE_OPTIONS}
                    onChange={(leaveType) => {
                      setLeaveTypeFilter(leaveType);
                      changePage("requests", 1);
                    }}
                    className="h-[42px] min-w-[180px] rounded-lg border-[#DDD9D2] text-sm"
                  />

                  <button
                    onClick={() => {
                      setStatusFilter("all");
                      setLeaveTypeFilter("all");
                      setSearch("");
                      changePage("requests", 1);
                    }}
                    className="
                      px-4 py-2.5
                      rounded-lg
                      text-sm
                      text-gray-600
                      hover:bg-white
                    "
                  >
                    Clear filters
                  </button>

                </div>

              )}

            </div>


            <div className={`overflow-x-auto ${refreshingClass}`}>

              <table className="w-full min-w-[1050px]">

                <thead>

                  <tr className="bg-[#F8F6F2] border-b border-[#E9E5DE]">

                    <th className="text-left px-6 py-4 text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Employee
                    </th>

                    <th className="text-left px-5 py-4 text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Leave Type
                    </th>

                    <th className="text-left px-5 py-4 text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Leave Period
                    </th>

                    <th className="text-left px-5 py-4 text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Duration
                    </th>

                    <th className="text-left px-5 py-4 text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Applied On
                    </th>

                    <th className="text-left px-5 py-4 text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Status
                    </th>

                    <th className="text-center px-5 py-4 text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Action
                    </th>

                  </tr>

                </thead>


                <tbody className="divide-y divide-[#EEEAE4]">

                  {leaveRequests.map((leave) => (

                    <tr
                      key={leave.id}
                      className="hover:bg-[#FBFAF8] transition"
                    >

                      <td className="px-6 py-4">

                        <div className="flex items-center gap-3">

                          <div
                            className="
                              w-10 h-10
                              rounded-full
                              bg-[#E9F1E6]
                              text-[#39733A]
                              flex items-center justify-center
                              text-xs font-bold
                            "
                          >
                            {leave.initials}
                          </div>

                          <div>

                            <p className="text-sm font-semibold">
                              {leave.employee}
                            </p>

                            <p className="text-xs text-gray-700 mt-0.5">
                              {leave.employeeId} · {leave.department}
                            </p>

                          </div>

                        </div>

                      </td>


                      <td className="px-5 py-4">

                        <p className="text-sm font-medium">
                          {leave.leaveType}
                        </p>

                        <p className="text-xs text-gray-600 mt-1">
                          {leave.reason}
                        </p>

                      </td>


                      <td className="px-5 py-4">

                        <p className="text-sm text-gray-700">
                          {formatDate(leave.startDate)}
                        </p>

                        <p className="text-xs text-gray-600 mt-1">
                          to {formatDate(leave.endDate)}
                        </p>

                      </td>


                      <td className="px-5 py-4">

                        <span className="text-sm font-semibold">
                          {leave.duration}
                        </span>

                        <span className="text-xs text-gray-700 ml-1">
                          {leave.duration === 1 ? "day" : "days"}
                        </span>

                      </td>


                      <td className="px-5 py-4 text-sm text-gray-600">
                        {formatDate(leave.appliedOn)}
                      </td>


                      <td className="px-5 py-4">

                        <span
                          className={`
                            inline-flex
                            px-2.5 py-1.5
                            rounded-full
                            border
                            text-xs font-semibold
                            ${getStatusStyle(leave.status)}
                          `}
                        >
                          {leave.status}
                        </span>

                      </td>


                      <td className="px-5 py-4">

                        <div className="flex justify-center">

                          <button
                            onClick={() => openReview(leave)}
                            className="
                              inline-flex items-center gap-2
                              px-3 py-2
                              rounded-lg
                              text-xs font-semibold
                              text-[#39733A]
                              hover:bg-[#EAF3E7]
                              transition
                            "
                          >
                            <Eye size={15} />
                            Review
                          </button>

                        </div>

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>


            {leaveRequests.length === 0 && (
              <TabMessage
                loading={loading}
                  skeleton={rowsSkeleton}
                title={
                  loading
                    ? "Loading leave requests..."
                    : tabData.requests
                    ? "No leave requests found"
                    : "Leave requests could not be loaded"
                }
                description={
                  !loading && tabData.requests
                    ? "Try changing your search or filters."
                    : ""
                }
              />
            )}

            <Pagination
              pagination={requestPage.pagination}
              disabled={loading}
              onPageChange={(nextPage) => changePage("requests", nextPage)}
            />

          </section>

        )}


        {/* =======================================================
            EMPLOYEE BALANCES
        ======================================================= */}

        {activeTab === "balances" && (

          <section
            className="
              bg-white
              border border-[#E5E1DA]
              rounded-2xl
              overflow-hidden
            "
          >

            <div className="p-6 border-b border-[#ECE8E1] flex flex-wrap items-center justify-between gap-3">

              <div>

                <h2 className="text-lg font-semibold">
                  Employee Leave Balances
                </h2>

                <p className="text-sm text-gray-700 mt-1">
                  Monitor entitlement, utilization and remaining leave.
                </p>

              </div>

              {lowBalanceOnly && (
                <button
                  type="button"
                  onClick={() => openTab("balances")}
                  className="
                    inline-flex items-center gap-2
                    px-3 py-2
                    rounded-lg
                    bg-[#FBF5E9]
                    border border-[#E9DBBD]
                    text-xs font-semibold text-[#806027]
                  "
                >
                  <AlertTriangle size={14} />
                  Low balance only
                  <X size={14} />
                </button>
              )}

            </div>


            {employees.length === 0 && (
              <TabMessage
                loading={loading}
                  skeleton={cardsSkeleton}
                title={
                  loading
                    ? "Loading leave balances..."
                    : tabData.balances
                    ? lowBalanceOnly
                      ? "No employees with low balance"
                      : "No leave balances found"
                    : "Leave balances could not be loaded"
                }
              />
            )}


            <div
              className={`
                grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4
                ${employees.length > 0 ? "p-6" : ""}
                ${refreshingClass}
              `}
            >

              {employees.map((employee) => (

                <div
                  key={employee.id}
                  className="
                    border border-[#E5E1DA]
                    rounded-2xl
                    p-5
                    hover:shadow-md
                    hover:border-[#D7D2C9]
                    transition-all
                  "
                >

                  <div className="flex items-center justify-between">

                    <div className="flex items-center gap-3">

                      <div
                        className="
                          w-10 h-10
                          rounded-full
                          bg-[#E9F1E6]
                          text-[#39733A]
                          flex items-center justify-center
                          text-xs font-bold
                        "
                      >
                        {employee.initials}
                      </div>

                      <div>

                        <p className="font-semibold text-sm">
                          {employee.name}
                        </p>

                        <p className="text-xs text-gray-700">
                          {employee.id} · {employee.department}
                        </p>

                      </div>

                    </div>

                    <button
                      onClick={() => setSelectedEmployee(employee)}
                      className="
                        w-8 h-8
                        rounded-lg
                        flex items-center justify-center
                        text-gray-600
                        hover:text-[#39733A]
                        hover:bg-[#EEF5EC]
                      "
                    >
                      <Eye size={16} />
                    </button>

                  </div>


                  <div className="mt-5">

                    <div className="flex justify-between text-xs mb-2">

                      <span className="text-gray-700">
                        Leave utilization
                      </span>

                      <span className="font-semibold">
                        {employee.utilization}%
                      </span>

                    </div>

                    <div className="h-2 rounded-full bg-[#ECE9E3] overflow-hidden">

                      <div
                        className="h-full rounded-full bg-[#4D8B4F]"
                        style={{
                          width: `${Math.min(100, employee.utilization)}%`,
                        }}
                      />

                    </div>

                  </div>


                  <div className="grid grid-cols-3 gap-3 mt-5">

                    <div>
                      <p className="text-xs text-gray-600">
                        Entitled
                      </p>

                      <p className="font-bold mt-1">
                        {employee.entitled}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-600">
                        Used
                      </p>

                      <p className="font-bold mt-1">
                        {employee.used}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-600">
                        Available
                      </p>

                      <p className="font-bold text-[#39733A] mt-1">
                        {employee.available}
                      </p>
                    </div>

                  </div>


                  {employee.pending > 0 && (

                    <div
                      className="
                        mt-4
                        px-3 py-2
                        rounded-lg
                        bg-[#FBF5E9]
                        text-[#806027]
                        text-xs
                      "
                    >
                      {employee.pending} pending{" "}
                      {employee.pending === 1 ? "day" : "days"} in requests
                    </div>

                  )}

                </div>

              ))}

            </div>

            <Pagination
              pagination={balancePage.pagination}
              disabled={loading}
              onPageChange={(nextPage) => changePage("balances", nextPage)}
            />

          </section>

        )}


        {/* =======================================================
            CALENDAR
        ======================================================= */}

        {activeTab === "calendar" && (

          <section
            className="
              bg-white
              border border-[#E5E1DA]
              rounded-2xl
              p-6
            "
          >

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

              <div>

                <h2 className="text-lg font-semibold">
                  Team Leave Calendar
                </h2>

                <p className="text-sm text-gray-700 mt-1">
                  See employee availability and planned leave.
                </p>

              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-gray-700">

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => changeCalendarMonth(-1)}
                    className="p-1.5 rounded-lg border border-[#DDD9D2] hover:bg-[#F8F6F2]"
                  >
                    <ChevronLeft size={14} />
                  </button>

                  <span className="min-w-[110px] text-center text-sm font-semibold text-[#301E0F]">
                    {new Date(`${calendarMonth}-01T00:00:00`).toLocaleDateString(
                      "en-IN",
                      { month: "long", year: "numeric" }
                    )}
                  </span>

                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => changeCalendarMonth(1)}
                    className="p-1.5 rounded-lg border border-[#DDD9D2] hover:bg-[#F8F6F2]"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#4D8B4F]" />
                  Approved
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#C6A15B]" />
                  Pending
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FACC15]" />
                  Holiday / Festival
                </div>

              </div>

            </div>


            <div className="mt-6 border border-[#E8E4DD] rounded-xl overflow-hidden">

              <div className="grid grid-cols-7 bg-[#F8F6F2] border-b border-[#E8E4DD]">

                {[
                  "Mon",
                  "Tue",
                  "Wed",
                  "Thu",
                  "Fri",
                  "Sat",
                  "Sun",
                ].map((day) => (

                  <div
                    key={day}
                    className="
                      px-3 py-3
                      text-center
                      text-xs font-semibold
                      text-gray-700
                    "
                  >
                    {day}
                  </div>

                ))}

              </div>


              {/* Never show another month's days under the selected month. */}
              {tabData.calendar?.month !== calendarMonth ? (
                <TabMessage
                  loading={loading}
                  skeleton={calendarSkeleton}
                  title={
                    loading
                      ? "Loading team calendar..."
                      : "Team calendar could not be loaded"
                  }
                />
              ) : (

              <div className={`grid grid-cols-7 ${refreshingClass}`}>

                {calendarCells.map((day, index) => (

                  <div
                    key={day?.date || `blank-${index}`}
                    className={`
                      min-h-[110px]
                      min-w-0
                      border-r border-b border-[#EEEAE4]
                      p-2
                      transition
                      ${
                        day?.holiday
                          ? "bg-[#FEF9C3] shadow-[inset_0_3px_0_#FACC15]"
                          : day?.is_weekend
                          ? "bg-[#FAFAF8]"
                          : "hover:bg-[#FBFAF8]"
                      }
                    `}
                  >

                    {day && (

                      <>
                        <div
                          className={`
                            text-xs font-semibold
                            ${
                              day.date === today
                                ? "w-7 h-7 rounded-full bg-[#4D8B4F] text-white flex items-center justify-center"
                                : day.holiday
                                ? "text-[#713F12]"
                                : "text-gray-700"
                            }
                          `}
                        >
                          {Number(day.date.slice(-2))}
                        </div>

                        {day.holiday && (
                          <div
                            title={day.holiday}
                            className="
                              mt-2
                              flex items-start gap-1.5
                              px-2 py-1.5
                              rounded-lg
                              bg-[#FDE047]
                              text-xs leading-4
                              font-bold
                              text-[#713F12]
                            "
                          >
                            <PartyPopper size={12} className="mt-0.5 shrink-0" />
                            <span className="min-w-0 break-words line-clamp-2">
                              {day.holiday}
                            </span>
                          </div>
                        )}

                        {(expandedDay === day.date
                          ? day.on_leave
                          : day.on_leave.slice(0, VISIBLE_LEAVES_PER_DAY)
                        ).map((leave) => (

                          <button
                            type="button"
                            key={leave.leave_id}
                            onClick={() => openReview({ id: leave.leave_id })}
                            title={`${leave.employee_name} (${leave.employee_id}) · ${formatStatus(leave.status)}`}
                            className={`
                              block w-full text-left
                              cursor-pointer hover:brightness-95
                              mt-2
                              px-2 py-1.5
                              rounded-lg
                              border-l-[3px]
                              text-xs
                              font-semibold
                              truncate
                              ${
                                formatStatus(leave.status) === "Approved"
                                  ? "bg-[#E8F3E5] text-[#39733A] border-[#4D8B4F]"
                                  : "bg-[#FBF5E9] text-[#806027] border-[#C6A15B]"
                              }
                            `}
                          >
                            {leave.employee_name}
                          </button>

                        ))}

                        {day.on_leave.length > VISIBLE_LEAVES_PER_DAY && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedDay(
                                expandedDay === day.date ? "" : day.date
                              )
                            }
                            className="mt-1.5 px-2 text-xs font-semibold text-[#39733A] hover:underline"
                          >
                            {expandedDay === day.date
                              ? "Show less"
                              : `+${day.on_leave.length - VISIBLE_LEAVES_PER_DAY} more`}
                          </button>
                        )}

                      </>

                    )}

                  </div>

                ))}

              </div>

              )}

            </div>

          </section>

        )}


        {/* =======================================================
            HISTORY
        ======================================================= */}

        {activeTab === "history" && (

          <section
            className="
              bg-white
              border border-[#E5E1DA]
              rounded-2xl
              overflow-hidden
            "
          >

            <div className="p-6 border-b border-[#ECE8E1] flex flex-wrap items-center justify-between gap-3">

              <div>

                <h2 className="text-lg font-semibold">
                  Leave History
                </h2>

                <p className="text-sm text-gray-700 mt-1">
                  Complete employee leave activity and decisions.
                </p>

              </div>

              {historyFilter && (
                <button
                  type="button"
                  onClick={() => openTab("history")}
                  className="
                    inline-flex items-center gap-2
                    px-3 py-2
                    rounded-lg
                    bg-[#EEF6EB]
                    border border-[#D6E8D1]
                    text-xs font-semibold text-[#39733A]
                  "
                >
                  {HISTORY_FILTER_LABELS[historyFilter]}
                  <X size={14} />
                </button>
              )}

            </div>


            {leaveHistory.length === 0 && (
              <TabMessage
                loading={loading}
                  skeleton={rowsSkeleton}
                title={
                  loading
                    ? "Loading leave history..."
                    : tabData.history
                    ? historyFilter
                      ? `No employees: ${HISTORY_FILTER_LABELS[historyFilter].toLowerCase()}`
                      : "No leave history found"
                    : "Leave history could not be loaded"
                }
              />
            )}


            <div className={`divide-y divide-[#EEEAE4] ${refreshingClass}`}>

              {leaveHistory.map((leave) => (

                <button
                  type="button"
                  key={leave.id}
                  onClick={() => openReview(leave)}
                  className="
                    w-full text-left cursor-pointer
                    px-6 py-5
                    flex flex-col lg:flex-row
                    lg:items-center
                    lg:justify-between
                    gap-4
                    hover:bg-[#FBFAF8]
                    transition
                  "
                >

                  <div className="flex items-center gap-4">

                    <div
                      className="
                        w-10 h-10
                        rounded-full
                        bg-[#E9F1E6]
                        text-[#39733A]
                        flex items-center justify-center
                        text-xs font-bold
                      "
                    >
                      {leave.initials}
                    </div>

                    <div>

                      <p className="text-sm font-semibold">
                        {leave.employee}
                      </p>

                      <p className="text-xs text-gray-700 mt-1">
                        {leave.leaveType} · {leave.duration}{" "}
                        {leave.duration === 1 ? "day" : "days"}
                      </p>

                    </div>

                  </div>


                  <div className="text-sm text-gray-600">
                    {formatDate(leave.startDate)} —{" "}
                    {formatDate(leave.endDate)}
                  </div>


                  <span
                    className={`
                      inline-flex self-start lg:self-auto
                      px-3 py-1.5
                      rounded-full
                      border
                      text-xs font-semibold
                      ${getStatusStyle(leave.status)}
                    `}
                  >
                    {leave.status}
                  </span>

                </button>

              ))}

            </div>

            <Pagination
              pagination={historyPage.pagination}
              disabled={loading}
              onPageChange={(nextPage) => changePage("history", nextPage)}
            />

          </section>

        )}

      </main>

      </>
      )}


      {/* =========================================================
          REVIEW DRAWER
      ========================================================= */}

      {selectedRequest && (

        <div className="fixed inset-0 z-[100]">

          <div
            className="
              absolute inset-0
              bg-[#201A14]/35
              backdrop-blur-[3px]
            "
            onClick={closeReview}
          />


          <aside
            className="
              absolute
              top-0 right-0
              h-full
              w-full max-w-[500px]
              bg-[#FBFBF9]
              shadow-[-12px_0_40px_rgba(0,0,0,0.10)]
              flex flex-col
            "
          >

            {/* Drawer Header */}

            <div
              className="
                px-6 py-5
                bg-white
                border-b border-[#E5E1DA]
              "
            >

              <div className="flex items-center justify-between">

                <div>

                  <div className="flex items-center gap-2 text-xs text-gray-700">

                    <span>Leave Management</span>

                    <ChevronRight size={13} />

                    <span className="text-[#301E0F]">
                      {review && review.status !== "Pending"
                        ? "Leave Details"
                        : "Review Request"}
                    </span>

                  </div>

                  <h2 className="text-xl font-bold mt-2">
                    Leave Request
                  </h2>

                </div>

                <button
                  onClick={closeReview}
                  className="
                    w-9 h-9
                    rounded-xl
                    flex items-center justify-center
                    text-gray-700
                    hover:bg-[#F5F3EF]
                    hover:text-gray-800
                    transition
                  "
                >
                  <X size={19} />
                </button>

              </div>

            </div>


            {/* Drawer body */}

            {!review && (
              <div className="flex-1 overflow-y-auto p-6">
                <TabMessage
                  loading={!detailFailed}
                  skeleton={detailSkeleton}
                  title={
                    detailFailed
                      ? "Leave request could not be loaded"
                      : "Loading leave request..."
                  }
                />
              </div>
            )}

            {review && (

            <div className="flex-1 overflow-y-auto p-6 space-y-5">

              {/* Employee profile */}

              <div
                className="
                  bg-white
                  border border-[#E5E1DA]
                  rounded-2xl
                  p-5
                "
              >

                <div className="flex items-center justify-between">

                  <div className="flex items-center gap-4">

                    <div
                      className="
                        w-12 h-12
                        rounded-full
                        bg-[#E8F1E5]
                        text-[#39733A]
                        flex items-center justify-center
                        font-bold
                      "
                    >
                      {review.initials}
                    </div>

                    <div>

                      <h3 className="font-semibold">
                        {review.employee}
                      </h3>

                      <p className="text-xs text-gray-700 mt-1">
                        {review.employeeId}
                      </p>

                      <p className="text-xs text-gray-700">
                        {review.department}
                      </p>

                    </div>

                  </div>

                  <span
                    className={`
                      px-2.5 py-1.5
                      rounded-full
                      border
                      text-xs
                      font-semibold
                      ${getStatusStyle(review.status)}
                    `}
                  >
                    {review.status}
                  </span>

                </div>


                <div className="grid grid-cols-2 gap-3 mt-5">

                  <div
                    className="
                      p-3
                      rounded-xl
                      bg-[#FAFAF8]
                      border border-[#ECE8E1]
                    "
                  >
                    <p className="text-xs text-gray-600">
                      Department
                    </p>

                    <p className="text-sm font-medium mt-1">
                      {review.department}
                    </p>
                  </div>

                  <div
                    className="
                      p-3
                      rounded-xl
                      bg-[#FAFAF8]
                      border border-[#ECE8E1]
                    "
                  >
                    <p className="text-xs text-gray-600">
                      Decided By
                    </p>

                    <p className="text-sm font-medium mt-1 truncate">
                      {review.decidedBy ||
                        (review.status === "Pending"
                          ? "Awaiting decision"
                          : "-")}
                    </p>
                  </div>

                </div>

              </div>


              {/* Request summary */}

              <div
                className="
                  bg-white
                  border border-[#E5E1DA]
                  rounded-2xl
                  p-5
                "
              >

                <div className="flex items-center gap-2 mb-4">

                  <div
                    className="
                      w-8 h-8
                      rounded-lg
                      bg-[#EAF3E7]
                      text-[#39733A]
                      flex items-center justify-center
                    "
                  >
                    <CalendarDays size={16} />
                  </div>

                  <div>

                    <p className="text-sm font-semibold">
                      Leave Details
                    </p>

                    <p className="text-xs text-gray-700">
                      Requested leave period
                    </p>

                  </div>

                </div>


                <div className="grid grid-cols-2 gap-3">

                  <div>
                    <p className="text-xs text-gray-600">
                      Leave Type
                    </p>

                    <p className="text-sm font-semibold mt-1">
                      {review.leaveType}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-600">
                      Duration
                    </p>

                    <p className="text-sm font-semibold mt-1">
                      {review.duration}{" "}
                      {review.duration === 1
                        ? "Day"
                        : "Days"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-600">
                      Start Date
                    </p>

                    <p className="text-sm font-semibold mt-1">
                      {formatDate(review.startDate)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-600">
                      End Date
                    </p>

                    <p className="text-sm font-semibold mt-1">
                      {formatDate(review.endDate)}
                    </p>
                  </div>

                </div>

              </div>


              {/* Reason */}

              <div
                className="
                  bg-white
                  border border-[#E5E1DA]
                  rounded-2xl
                  p-5
                "
              >

                <p className="text-xs font-bold text-gray-600 uppercase tracking-wider">
                  Employee Reason
                </p>

                <div
                  className="
                    mt-3
                    p-4
                    rounded-xl
                    bg-[#F8F6F2]
                    border border-[#E9E4DC]
                  "
                >
                  <p className="text-sm text-gray-700 leading-6">
                    {review.reason}
                  </p>
                </div>

              </div>


              {/* Balance impact */}

              <div
                className="
                  bg-white
                  border border-[#E5E1DA]
                  rounded-2xl
                  p-5
                "
              >

                <div className="flex items-center justify-between mb-4">

                  <div>

                    <p className="text-sm font-semibold">
                      Leave Balance Impact
                    </p>

                    <p className="text-xs text-gray-700 mt-1">
                      Balance after this request is approved
                    </p>

                  </div>

                  <div
                    className="
                      w-8 h-8
                      rounded-lg
                      bg-[#F7F0E3]
                      text-[#806027]
                      flex items-center justify-center
                    "
                  >
                    <BriefcaseBusiness size={16} />
                  </div>

                </div>


                <div className="flex items-center justify-between">

                  <div>

                    <p className="text-xs text-gray-600">
                      Current
                    </p>

                    <p className="text-2xl font-bold mt-1">
                      {currentBalance}
                    </p>

                    <p className="text-xs text-gray-600">
                      days
                    </p>

                  </div>


                  <div
                    className="
                      w-9 h-9
                      rounded-full
                      bg-[#F8F6F2]
                      flex items-center justify-center
                      text-gray-600
                    "
                  >
                    <ArrowRight size={17} />
                  </div>


                  <div className="text-right">

                    <p className="text-xs text-gray-600">
                      After approval
                    </p>

                    <p className="text-2xl font-bold text-[#39733A] mt-1">
                      {balanceAfter}
                    </p>

                    <p className="text-xs text-gray-600">
                      days
                    </p>

                  </div>

                </div>


                <div
                  className="
                    mt-4
                    flex items-center gap-2
                    px-3 py-2.5
                    rounded-xl
                    bg-[#F8F6F2]
                    text-xs text-gray-600
                  "
                >
                  {balanceAfter < 0 ? (
                    <AlertTriangle
                      size={15}
                      className="text-[#806027]"
                    />
                  ) : (
                    <CircleCheck
                      size={15}
                      className="text-[#39733A]"
                    />
                  )}

                  {review.status !== "Pending"
                    ? `This request has already been ${review.status.toLowerCase()}.`
                    : balanceAfter < 0
                    ? "Leave balance is not sufficient for this request."
                    : "Leave balance is sufficient for this request."}
                </div>

              </div>


              {/* Applied information */}

              <div
                className="
                  flex items-center justify-between
                  px-1
                  text-xs text-gray-700
                "
              >

                <span>
                  Applied on
                </span>

                <span className="font-medium text-gray-700">
                  {formatDate(review.appliedOn)}
                </span>

              </div>

              {review.decidedOn && (
                <div className="flex items-center justify-between px-1 text-xs text-gray-700">
                  <span>Decided on</span>
                  <span className="font-medium text-gray-700">
                    {formatDate(review.decidedOn)}
                  </span>
                </div>
              )}

              {activeTab === "history" && (
                <div className="bg-white border border-[#E5E1DA] rounded-2xl p-5">

                  <p className="text-sm font-semibold">
                    Other Leaves by {review.employee}
                  </p>

                  {otherLeaves.length === 0 && (
                    <p className="text-xs text-gray-700 mt-2">
                      No other leaves this year.
                    </p>
                  )}

                  {otherLeaves.map((leave) => (
                    <div
                      key={leave.id}
                      className="mt-3 pt-3 border-t border-[#EEEAE4] flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium">
                          {formatDate(leave.startDate)} — {formatDate(leave.endDate)}
                        </p>
                        <p className="text-xs text-gray-700 mt-1 break-words">
                          {leave.leaveType} · {leave.reason}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-full border text-xs font-semibold ${getStatusStyle(leave.status)}`}
                      >
                        {leave.status}
                      </span>
                    </div>
                  ))}

                </div>
              )}

            </div>

            )}


            {/* Footer */}

            {review?.status === "Pending" ? (

              <div
                className="
                  p-5
                  bg-white
                  border-t border-[#E5E1DA]
                "
              >

                <p className="text-xs text-gray-700 mb-3">
                  Review the request details before taking an action.
                </p>

                <div className="grid grid-cols-2 gap-3">

                  <button
                    disabled={Boolean(decision)}
                    onClick={() => decideLeave(review.id, "rejected")}
                    className="
                      inline-flex
                      items-center
                      justify-center
                      gap-2
                      px-4 py-3
                      rounded-xl
                      border border-[#DECAC3]
                      bg-[#FCF8F6]
                      text-[#8A3E2F]
                      text-sm
                      font-semibold
                      hover:bg-[#F7ECE8]
                      transition
                      disabled:opacity-60 disabled:cursor-not-allowed
                    "
                  >
                    <CircleX size={17} />
                    {decision === "rejected" ? "Rejecting..." : "Reject"}
                  </button>

                  <button
                    disabled={Boolean(decision)}
                    onClick={() => decideLeave(review.id, "approved")}
                    className="
                      inline-flex
                      items-center
                      justify-center
                      gap-2
                      px-4 py-3
                      rounded-xl
                      bg-[#4D8B4F]
                      text-white
                      text-sm
                      font-semibold
                      hover:bg-[#427745]
                      transition
                      shadow-sm
                      disabled:opacity-60 disabled:cursor-not-allowed
                    "
                  >
                    <CircleCheck size={17} />
                    {decision === "approved" ? "Approving..." : "Approve"}
                  </button>

                </div>

              </div>

            ) : (

              <div
                className="
                  p-5
                  bg-white
                  border-t border-[#E5E1DA]
                "
              >

                <button
                  onClick={closeReview}
                  className="
                    w-full
                    px-4 py-3
                    rounded-xl
                    border border-[#DDD9D2]
                    text-sm font-semibold
                    text-gray-700
                    hover:bg-[#F8F6F2]
                  "
                >
                  Close
                </button>

              </div>

            )}

          </aside>

        </div>

      )}


      {/* =========================================================
          EMPLOYEE BALANCE DRAWER
      ========================================================= */}

      {selectedEmployee && (

        <div className="fixed inset-0 z-[110]">

          <div
            className="
              absolute inset-0
              bg-[#201A14]/35
              backdrop-blur-[3px]
            "
            onClick={() => setSelectedEmployee(null)}
          />

          <aside
            className="
              absolute
              top-0 right-0
              h-full
              w-full max-w-[440px]
              bg-[#FBFBF9]
              shadow-[-12px_0_40px_rgba(0,0,0,0.10)]
            "
          >

            <div
              className="
                px-6 py-5
                bg-white
                border-b border-[#E5E1DA]
              "
            >

              <div className="flex items-center justify-between">

                <div>

                  <p className="text-xs text-gray-700">
                    Employee Profile
                  </p>

                  <h2 className="text-xl font-bold mt-1">
                    Leave Balance
                  </h2>

                </div>

                <button
                  onClick={() => setSelectedEmployee(null)}
                  className="
                    w-9 h-9
                    rounded-xl
                    flex items-center justify-center
                    text-gray-700
                    hover:bg-[#F5F3EF]
                  "
                >
                  <X size={19} />
                </button>

              </div>

            </div>


            <div className="p-6">

              <div
                className="
                  bg-white
                  border border-[#E5E1DA]
                  rounded-2xl
                  p-5
                "
              >

                <div className="flex items-center gap-4">

                  <div
                    className="
                      w-14 h-14
                      rounded-full
                      bg-[#E8F1E5]
                      text-[#39733A]
                      flex items-center justify-center
                      text-lg font-bold
                    "
                  >
                    {selectedEmployee.initials}
                  </div>

                  <div>

                    <p className="font-semibold">
                      {selectedEmployee.name}
                    </p>

                    <p className="text-xs text-gray-700 mt-1">
                      {selectedEmployee.department} ·{" "}
                      {selectedEmployee.id}
                    </p>

                  </div>

                </div>

              </div>


              <div className="grid grid-cols-2 gap-3 mt-5">

                <div className="bg-white border border-[#E5E1DA] rounded-xl p-4">
                  <p className="text-xs text-gray-700">
                    Entitled
                  </p>

                  <p className="text-2xl font-bold mt-1">
                    {selectedEmployee.entitled}
                  </p>

                  <p className="text-xs text-gray-600 mt-1">
                    days / year
                  </p>
                </div>

                <div className="bg-white border border-[#E5E1DA] rounded-xl p-4">
                  <p className="text-xs text-gray-700">
                    Used
                  </p>

                  <p className="text-2xl font-bold mt-1">
                    {selectedEmployee.used}
                  </p>

                  <p className="text-xs text-gray-600 mt-1">
                    days used
                  </p>
                </div>

                <div className="bg-white border border-[#E5E1DA] rounded-xl p-4">
                  <p className="text-xs text-gray-700">
                    Pending
                  </p>

                  <p className="text-2xl font-bold text-[#806027] mt-1">
                    {selectedEmployee.pending}
                  </p>

                  <p className="text-xs text-gray-600 mt-1">
                    days pending
                  </p>
                </div>

                <div className="bg-white border border-[#E5E1DA] rounded-xl p-4">
                  <p className="text-xs text-gray-700">
                    Available
                  </p>

                  <p className="text-2xl font-bold text-[#39733A] mt-1">
                    {selectedEmployee.available}
                  </p>

                  <p className="text-xs text-gray-600 mt-1">
                    days remaining
                  </p>
                </div>

              </div>


              <div
                className="
                  mt-5
                  bg-white
                  border border-[#E5E1DA]
                  rounded-2xl
                  p-5
                "
              >

                <div className="flex justify-between text-sm mb-2">

                  <span className="text-gray-700">
                    Leave utilization
                  </span>

                  <span className="font-semibold">
                    {selectedEmployee.utilization}%
                  </span>

                </div>

                <div className="h-2.5 bg-[#ECE9E3] rounded-full overflow-hidden">

                  <div
                    className="h-full bg-[#4D8B4F] rounded-full"
                    style={{
                      width: `${Math.min(
                        100,
                        selectedEmployee.utilization
                      )}%`,
                    }}
                  />

                </div>

              </div>


              {selectedEmployee.isLowBalance && (

                <div
                  className="
                    mt-4
                    p-4
                    rounded-xl
                    bg-[#FBF5E9]
                    border border-[#E9DBBD]
                    flex items-start gap-3
                  "
                >

                  <AlertTriangle
                    size={18}
                    className="text-[#806027] mt-0.5"
                  />

                  <div>

                    <p className="text-sm font-semibold text-[#705522]">
                      Leave balance attention
                    </p>

                    <p className="text-xs text-[#806027] mt-1 leading-5">
                      This employee has a relatively low remaining leave
                      balance and may need monitoring.
                    </p>

                  </div>

                </div>

              )}

            </div>

          </aside>

        </div>

      )}

    </div>
  );
};

export default HRLeaveManagement;