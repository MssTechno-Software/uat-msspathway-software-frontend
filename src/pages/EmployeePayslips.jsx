import { useCallback, useEffect, useRef, useState } from "react";
import {
    FiCalendar,
    FiCheckCircle,
    FiChevronRight,
    FiClock,
    FiEye,
    FiFileText,
    FiCreditCard,
    FiAlertCircle,
    FiBell,
    FiLoader,
    FiRefreshCw,
    FiCheck,
    FiTrendingUp,
    FiX,
    FiUser,
} from "react-icons/fi";
import { FaRupeeSign } from "react-icons/fa";

import api from "../api/axios";
import ApiErrorModal from "../container/ApiErrorModal";
import PayslipPDF from "../container/PayslipPDF";
import SearchBox from "../container/SearchBox";
import { getEmployeeId } from "../services/authSession";
import { getApiErrorMessage } from "../utils/apiErrorHandler";
import { Dropdown } from "./HRDashboardPage";
import { InMobileHeader } from "../container/MobileHeader";

const YEAR_OPTION_COUNT = 5;

const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

const ATTENDANCE_FIELDS = [
    ["present_days", "Present Days"],
    ["paid_leave_days", "Paid Leave Days"],
    ["unpaid_leave_days", "Unpaid Leave Days"],
    ["missing_timesheet_days", "Missing Timesheet Days"],
    ["lop_days", "LOP Days"],
];

const MONTH_OPTIONS = [
    { value: "", label: "All Months" },
    ...MONTHS.map((month, index) => ({
        value: String(index + 1),
        label: month,
    })),
];

// Format currency

const currency = (value) => {
    const amount = Number(value || 0);

    return `₹${amount.toLocaleString("en-IN", {
        minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
        maximumFractionDigits: 2,
    })}`;
};

// Date-only values are parsed as local dates to avoid a timezone shift.
const formatDate = (value) => {
    const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);

    return !value || Number.isNaN(date.getTime())
        ? ""
        : date.toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
};

// Map an API payslip to the fields used by this page.
const mapPayslip = (row, payslips = []) => {
    // "payslips" holds the same full payslip that HR sees.
    const details = payslips.find(
        (payslip) => payslip.payslip_id === row.payslip_id
    );

    return {
        id: row.payslip_id,
        month: row.month_label,
        shortMonth: row.short_month,
        gross: row.gross_salary,
        deductions: row.total_deductions ?? details?.total_deductions,
        netPay: row.net_pay,
        // The API lists only payslips finalized by HR.
        status: row.status || "Processed",
        payPeriod: row.pay_period || row.month_label,
        generatedDate: formatDate(row.generated_on),
        workingDays: details?.attendance.working_days,
        paidDays: details?.attendance.paid_days,
        details,
    };
};

// The full payslip PDF needs the salary details; otherwise show the totals.
const getPdfProps = (payslip, employee) =>
    payslip.details
        ? {
            // The employee API lists only finalized payslips.
            payslip: { ...payslip.details, status: "finalized" },
            showDepartment: false,
        }
        : { statement: { ...payslip, employee } };

const mapResponse = (data) => {
    const current = data.current_payslip
        ? mapPayslip(data.current_payslip, data.payslips)
        : null;

    // The attendance in the summary belongs to the current payslip.
    if (current) {
        current.workingDays ??= data.summary.working_days;
        current.paidDays ??= data.summary.paid_days;
    }

    return {
        employee: {
            id: data.employee.employee_id,
            name: data.employee.employee_name,
            designation: data.employee.designation || "-",
        },
        summary: data.summary,
        current,
        previous: data.previous_payslips
            .filter((row) => row.payslip_id !== current?.id)
            .map((row) => mapPayslip(row, data.payslips)),
        totalNetPay: data.total_available_net_pay,
        note: data.note,
    };
};

const getQueryKey = (year, month, search) => `${year}|${month}|${search}`;

// The backend explains 4xx errors, for example when access is not allowed.
const getErrorText = (error) => {
    const status = error?.response?.status;
    const detail = error?.response?.data?.detail;

    if (
        status >= 400 &&
        status < 500 &&
        status !== 401 &&
        typeof detail === "string" &&
        detail
    ) {
        return detail;
    }

    return status === 403
        ? "You do not have permission to view these payslips."
        : getApiErrorMessage(error, "Unable to load payslips. Please try again.");
};

const EmployeePayslips = () => {
    const [employeeCode] = useState(getEmployeeId);
    const [currentYear] = useState(() => String(new Date().getFullYear()));

    const [selectedPayslip, setSelectedPayslip] = useState(null);

    const [showNotifications, setShowNotifications] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [appliedSearch, setAppliedSearch] = useState("");
    const [selectedYear, setSelectedYear] = useState(currentYear);
    const [selectedMonth, setSelectedMonth] = useState("");

    // Responses kept by year, month and search, so they can be reused.
    const [results, setResults] = useState({});
    const [lastLoadedKey, setLastLoadedKey] = useState(null);

    // Everything loaded or currently loading. Prevents duplicate requests.
    const requested = useRef(new Set());

    // After a submitted search, the page scrolls to the matching section.
    const [searchRun, setSearchRun] = useState(0);
    const scrolledRun = useRef(0);
    const currentSection = useRef(null);
    const previousSection = useRef(null);

    const [downloadError, setDownloadError] = useState("");
    const [readNotificationIds, setReadNotificationIds] = useState([]);

    // Load payslips

    const loadPayslips = useCallback(async (year, month, search) => {
        const key = getQueryKey(year, month, search);

        if (requested.current.has(key)) return;
        requested.current.add(key);

        try {
            setResults((prev) => ({ ...prev, [key]: undefined }));

            const { data } = await api.get(
                `/hr/dashboard/employee-payslips/${encodeURIComponent(employeeCode)}`,
                {
                    params: {
                        year: Number(year),
                        month: month ? Number(month) : undefined,
                        search: search || undefined,
                    },
                }
            );
            const result = { data: mapResponse(data) };

            setResults((prev) => ({ ...prev, [key]: result }));
            setLastLoadedKey(key);
        } catch (error) {
            requested.current.delete(key);
            setResults((prev) => ({
                ...prev,
                [key]: { error: getErrorText(error) },
            }));
        }
    }, [employeeCode]);

    useEffect(() => {
        if (employeeCode) {
            loadPayslips(selectedYear, selectedMonth, appliedSearch);
        }
    }, [employeeCode, selectedYear, selectedMonth, appliedSearch, loadPayslips]);

    // Derived data

    const result = results[getQueryKey(selectedYear, selectedMonth, appliedSearch)];
    const loadError = employeeCode
        ? result?.error
        : "Your employee ID is not available. Please sign in again.";
    const isLoading = !result && !loadError;

    // Keep the previous payslips on screen while a filter is loading.
    const data = result?.data || results[lastLoadedKey]?.data;
    const { employee, summary } = data || {};
    const topPayslip = data?.current;
    const previousPayslips = data?.previous || [];

    // Wait for the results of the submitted search before scrolling.
    useEffect(() => {
        if (searchRun === scrolledRun.current || !result?.data) return;
        scrolledRun.current = searchRun;

        // The latest month is shown in the current card; other months below it.
        const inCurrent = result.data.current?.month
            ?.toLowerCase()
            .includes(appliedSearch.toLowerCase());
        const section = inCurrent ? currentSection : previousSection;

        section.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, [searchRun, result, appliedSearch]);

    const availableYears = Array.from(
        { length: YEAR_OPTION_COUNT },
        (_, index) => String(currentYear - index)
    );

    const hasActiveFilters =
        Boolean(searchTerm.trim() || appliedSearch) ||
        selectedYear !== currentYear ||
        selectedMonth !== "";

    // Notifications

    const latestPayslip = results[getQueryKey(currentYear, "", "")]?.data?.current;
    const notifications = latestPayslip
        ? [
            {
                id: latestPayslip.id,
                title: "Payslip Ready",
                message: `Your ${latestPayslip.month} payslip has been approved by HR and is now available to view.`,
                payslip: latestPayslip,
                isRead: readNotificationIds.includes(latestPayslip.id),
                time: latestPayslip.generatedDate,
            },
        ]
        : [];

    const unreadNotifications = notifications.filter(
        (notification) => !notification.isRead
    ).length;

    const markAllNotificationsAsRead = () => {
        setReadNotificationIds(
            notifications.map((notification) => notification.id)
        );
    };

    const handleNotificationClick = (notification) => {
        markAllNotificationsAsRead();
        setSelectedPayslip(notification.payslip);
        setShowNotifications(false);
    };

    const showDownloadError = () =>
        setDownloadError("The PDF could not be created. Please try again.");

    // Render

    return (
        <div className="min-h-screen bg-[#F5F6F4] text-slate-800">
            {isLoading && !data && (
                <div
                    className="fixed inset-0 bg-black/40 z-9999 flex items-center justify-center"
                    role="status"
                >
                    <div className="p-6 flex flex-col items-center gap-3">
                        <FiLoader className="animate-spin text-4xl text-green-800" />
                        <p className="text-gray-800 font-medium">Please wait...</p>
                    </div>
                </div>
            )}

            <ApiErrorModal
                title="Unable to Download Payslip"
                message={downloadError}
                onClose={() => setDownloadError("")}
            />

            {/* Page Header */}

            <header className="border-b border-slate-200/80 bg-white">
                <div className="mx-auto w-full max-w-[1500px] px-5 py-5 sm:px-7 lg:px-9">
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                        {/* Title */}

                        <div className="flex items-center gap-4">
                            <div
                                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#DCE8DC] bg-[#F1F6F1] text-[#4D8B4F] shadow-sm"
                            >
                                <FaRupeeSign size={21} />
                            </div>

                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1
                                        className="text-xl font-bold tracking-tight text-[#2F241C] sm:text-2xl"
                                    >
                                        Payslips
                                    </h1>

                                </div>

                                <p className="mt-1 text-sm leading-5 text-slate-500">
                                    View your monthly salary statements and
                                    download generated payslips.
                                </p>
                            </div>
                        </div>

                        {/* Search  Filters  Notification */}

                        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:justify-end">
                            <SearchBox
                                value={searchTerm}
                                appliedValue={appliedSearch}
                                placeholder="Search payslips..."
                                onChange={setSearchTerm}
                                onSearch={(text) => {
                                    setAppliedSearch(text);
                                    if (text) setSearchRun((run) => run + 1);
                                }}
                                className="w-full sm:w-[250px]"
                            />

                            <div className="w-24">
                                <Dropdown
                                    label="Filter by year"
                                    value={selectedYear}
                                    options={availableYears.map((year) => ({
                                        value: year,
                                        label: year,
                                    }))}
                                    onChange={setSelectedYear}
                                    className="h-10 rounded-xl border-slate-200 text-xs"
                                />
                            </div>

                            <div className="w-36">
                                <Dropdown
                                    label="Filter by month"
                                    value={selectedMonth}
                                    options={MONTH_OPTIONS}
                                    onChange={setSelectedMonth}
                                    className="h-10 rounded-xl border-slate-200 text-xs"
                                />
                            </div>

                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchTerm("");
                                        setAppliedSearch("");
                                        setSelectedYear(currentYear);
                                        setSelectedMonth("");
                                    }}
                                    className="flex h-10 shrink-0 items-center rounded-xl px-2 text-[11px] font-semibold text-slate-400 transition hover:text-[#4D8B4F]"
                                >
                                    Clear
                                </button>
                            )}

                            <InMobileHeader>
                                <button
                                    type="button"
                                    onClick={() => setShowNotifications((current) => !current)}
                                    className="group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-[0_4px_16px_rgba(15,23,42,0.04)] max-md:border-0 max-md:bg-white/10 max-md:text-white transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800"
                                    aria-label="Notifications"
                                >
                                    <FiBell size={17} />
                                    {unreadNotifications > 0 && (
                                        <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white max-md:border-[#301E0F] bg-[#DC2626] px-1 text-[9px] font-bold leading-none text-white">
                                            {unreadNotifications}
                                        </span>
                                    )}
                                </button>
                            </InMobileHeader>
                        </div>

                        {/* Notification Drawer */}

                        {showNotifications && (
                            <>
                                <button
                                    type="button"
                                    aria-label="Close notifications"
                                    onClick={() => setShowNotifications(false)}
                                    className="fixed inset-0 z-[60] cursor-default bg-slate-950/20 backdrop-blur-[2px]"
                                />

                                <aside
                                    className="fixed right-0 top-0 z-[70] flex h-screen w-full max-w-[400px] flex-col overflow-hidden border-l border-slate-200/80 bg-[#F8FAF8] shadow-[-24px_0_70px_rgba(15,23,42,0.16)]"
                                >
                                    {/* Drawer Header */}
                                    <div className="relative overflow-hidden border-b border-slate-200/80 bg-white px-6 pb-5 pt-6">
                                        <div className="pointer-events-none absolute -right-16 -top-20 h-44 w-44 rounded-full bg-[#EAF2EA] blur-2xl" />
                                        <div className="pointer-events-none absolute -bottom-20 left-16 h-32 w-32 rounded-full bg-[#F1E8E1] blur-3xl" />

                                        <div className="relative flex items-start justify-between gap-4">
                                            <div className="flex items-center gap-3.5">
                                                <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-[17px] border border-[#DDE8DD] bg-[#F2F7F2] text-[#4D8B4F] shadow-[0_6px_18px_rgba(77,139,79,0.10)]">
                                                    <FiBell size={20} strokeWidth={2.2} />
                                                    {unreadNotifications > 0 && (
                                                        <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-[#DC2626] px-1 text-[9px] font-extrabold text-white shadow-[0_4px_10px_rgba(220,38,38,0.25)]">
                                                            {unreadNotifications}
                                                        </span>
                                                    )}
                                                </div>

                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <p className="text-[17px] font-bold tracking-[-0.02em] text-slate-800">
                                                            Notifications
                                                        </p>
                                                        <span className="rounded-full bg-[#F1F5F1] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-[#4D8B4F]">
                                                            Payroll
                                                        </span>
                                                    </div>
                                                    <p className="mt-1 text-[11px] font-medium text-slate-400">
                                                        Important updates from MSS Pathway
                                                    </p>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => setShowNotifications(false)}
                                                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 shadow-sm transition-all duration-200 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700"
                                                aria-label="Close notifications"
                                            >
                                                <FiX size={17} />
                                            </button>
                                        </div>
                                    </div>

                                    {/* Summary Bar */}
                                    <div className="border-b border-slate-200/70 bg-white px-6 py-3.5">
                                        <div className="flex items-center justify-between gap-4">
                                            <div className="flex items-center gap-2.5">
                                                <span className="h-2 w-2 rounded-full bg-[#DC2626] shadow-[0_0_0_4px_rgba(220,38,38,0.08)]" />
                                                <p className="text-[11px] font-semibold text-slate-600">
                                                    {unreadNotifications === 1
                                                        ? "1 unread notification"
                                                        : `${unreadNotifications} unread notifications`}
                                                </p>
                                            </div>

                                            {unreadNotifications > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={markAllNotificationsAsRead}
                                                    className="text-[10px] font-bold text-[#4D8B4F] transition-colors hover:text-[#3D713F]"
                                                >
                                                    Mark all as read
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Notification Content */}
                                    <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
                                        {notifications.length === 0 && (
                                            <p className="py-10 text-center text-[11px] font-medium text-slate-400">
                                                No notifications
                                            </p>
                                        )}
                                        {notifications.map((notification) => (
                                            <button
                                                key={notification.id}
                                                type="button"
                                                onClick={() => handleNotificationClick(notification)}
                                                className={`group relative w-full overflow-hidden rounded-[20px] border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(15,23,42,0.08)] ${notification.isRead
                                                    ? "border-slate-200 bg-white"
                                                    : "border-[#D7E6D7] bg-white shadow-[0_8px_24px_rgba(77,139,79,0.06)]"
                                                    }`}
                                            >
                                                {!notification.isRead && (
                                                    <span className="absolute left-0 top-0 h-full w-[3px] bg-[#4D8B4F]" />
                                                )}

                                                {/* Top Row */}
                                                <div className="flex items-center gap-3">
                                                    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] border border-[#DCE8DC] bg-[#F3F8F3] text-[#4D8B4F]">
                                                        <FiFileText size={17} strokeWidth={2} />
                                                        <span className="absolute -bottom-1 -right-1 flex h-[17px] w-[17px] items-center justify-center rounded-full border-2 border-white bg-[#4D8B4F] text-white shadow-sm">
                                                            <FiCheck size={8} strokeWidth={3} />
                                                        </span>
                                                    </div>

                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-1.5">
                                                            <p className="truncate text-[13px] font-bold tracking-[-0.01em] text-slate-800">
                                                                {notification.title}
                                                            </p>
                                                            {!notification.isRead && (
                                                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#DC2626]" />
                                                            )}
                                                        </div>
                                                        <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.11em] text-[#4D8B4F]">
                                                            Salary & Payroll
                                                        </p>
                                                    </div>

                                                    <span className="shrink-0 self-start pt-0.5 text-[9px] font-semibold text-slate-400">
                                                        {notification.time}
                                                    </span>
                                                </div>

                                                {/* Message */}
                                                <p className="mt-3 pl-[52px] text-[10px] leading-[1.55] text-slate-500">
                                                    {notification.message}
                                                </p>

                                                {/* Payslip Summary */}
                                                <div className="mt-3 flex items-center justify-between rounded-[14px] border border-slate-100 bg-[#FAFBFA] px-3 py-2.5">
                                                    <div className="flex min-w-0 items-center gap-2.5">
                                                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[10px] bg-white text-[#4D8B4F] shadow-[0_2px_7px_rgba(15,23,42,0.06)]">
                                                            <FaRupeeSign size={11} />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-[8px] font-bold uppercase tracking-[0.08em] text-slate-400">
                                                                {notification.payslip.month}
                                                            </p>
                                                            <p className="mt-0.5 truncate text-[11px] font-bold text-slate-700">
                                                                Payslip approved
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EDF6ED] px-2 py-1 text-[8px] font-bold text-[#4D8B4F]">
                                                        <FiCheckCircle size={10} />
                                                        {notification.payslip.status}
                                                    </span>
                                                </div>

                                                {/* Action Row */}
                                                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                                                    <span className="flex items-center gap-1.5 text-[9px] font-medium text-slate-400">
                                                        <FiClock size={10} />
                                                        Approved by HR
                                                    </span>

                                                    <span className="inline-flex items-center gap-1 rounded-[9px] bg-[#F0F6F0] px-2.5 py-1.5 text-[9px] font-bold text-[#4D8B4F] transition-all duration-200 group-hover:bg-[#E5F0E5]">
                                                        View Payslip
                                                        <FiChevronRight size={11} className="transition-transform duration-200 group-hover:translate-x-0.5" />
                                                    </span>
                                                </div>
                                            </button>
                                        ))}
                                    </div>

                                    {/* Drawer Footer */}
                                    <div className="border-t border-slate-200/70 bg-white px-5 py-3">
                                        <p className="text-center text-[9px] font-medium text-slate-400">
                                            Payroll notifications appear here
                                        </p>
                                    </div>
                                </aside>
                            </>
                        )}

                    </div>
                </div>
            </header>

            {/* Main */}

            <main
                className={`mx-auto w-full max-w-[1500px] px-5 py-6 transition-opacity sm:px-7 lg:px-9 lg:py-8 ${isLoading && data ? "pointer-events-none opacity-60" : ""}`}
                aria-busy={isLoading}
            >
                {loadError ? (
                    <EmptyState
                        icon={<FiAlertCircle size={17} />}
                        title="Payslips could not be loaded"
                        message={loadError}
                        action={
                            employeeCode && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        loadPayslips(
                                            selectedYear,
                                            selectedMonth,
                                            appliedSearch
                                        )
                                    }
                                    className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition duration-200 hover:bg-slate-50 hover:shadow-md"
                                >
                                    <FiRefreshCw size={14} />
                                    Try Again
                                </button>
                            )
                        }
                    />
                ) : !data ? (
                    <PayslipsSkeleton />
                ) : (
                <>
                {/* Summary Cards */}

                <section
                    className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
                >
                    {/* Net Pay */}

                    <div
                        className="group relative overflow-hidden rounded-[22px] bg-[#2F241C] p-5 text-white shadow-[0_10px_30px_rgba(47,36,28,0.10)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_35px_rgba(47,36,28,0.14)]"
                    >
                        <div
                            className="absolute -right-12 -top-12 h-32 w-32 rounded-full border border-white/[0.06] bg-white/[0.03]"
                        />

                        <div
                            className="absolute -bottom-10 -left-8 h-24 w-24 rounded-full bg-white/[0.025]"
                        />

                        <div className="relative">
                            <div className="flex items-start justify-between">
                                <div>
                                    <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/45">
                                        Latest Net Pay
                                    </p>

                                    <p className="mt-2 text-2xl font-bold tracking-tight sm:text-[26px]">
                                        {summary.latest_month_label ? currency(summary.latest_net_pay) : "--"}
                                    </p>
                                </div>

                                <div
                                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.07] text-[#EADBC8]"
                                >
                                    <FaRupeeSign size={19} />
                                </div>
                            </div>

                            <div className="mt-5 flex items-center gap-2">
                                <FiTrendingUp size={13} />

                                <span className="text-[11px] text-white/55">
                                    {summary.latest_month_label || "No payslip available"}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Available Payslips */}

                    <SummaryCard
                        label="Available Payslips"
                        value={summary.available_payslips}
                        description="Generated salary statements"
                        icon={<FiFileText size={18} />}
                        iconClass="bg-[#EEF4EE] text-[#4D8B4F]"
                    />

                    {/* Paid Days */}

                    <SummaryCard
                        label="Paid Days"
                        value={
                            <>
                                {summary.paid_days}
                                <span className="ml-1 text-sm font-medium text-slate-400">
                                    / {summary.working_days}
                                </span>
                            </>
                        }
                        description="Attendance considered for payroll"
                        icon={<FiCalendar size={18} />}
                        iconClass="bg-[#F3EFEA] text-[#6B2D1A]"
                    />

                    {/* Ytd Net Pay */}

                    <SummaryCard
                        label="YTD Net Pay"
                        value={currency(summary.ytd_net_pay)}
                        description={`Total net pay for ${summary.year}`}
                        icon={<FiTrendingUp size={18} />}
                        iconClass="bg-[#EEF4EE] text-[#4D8B4F]"
                    />
                </section>

                {/* Current Payslip */}

                <section ref={currentSection} className="mt-8 scroll-mt-4 max-md:scroll-mt-18">
                    <SectionHeading
                        eyebrow="Latest Statement"
                        title="Current Payslip"
                        rightContent={
                            topPayslip?.generatedDate && (
                                <span className="hidden text-xs text-slate-400 sm:block">
                                    Updated {topPayslip.generatedDate}
                                </span>
                            )
                        }
                    />

                    {!topPayslip ? (
                        <EmptyState
                            icon={<FiFileText size={17} />}
                            title="No payslips found"
                            message={
                                appliedSearch || selectedMonth
                                    ? "No payslip matches the selected search or filters."
                                    : `No finalized payslips are available for ${selectedYear}.`
                            }
                        />
                    ) : (
                    <div
                        className="overflow-hidden rounded-[26px] border border-slate-200 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.045)]"
                    >
                        {/* Card Header */}

                        <div className="border-b border-slate-100 px-5 py-5 sm:px-7">
                            <div
                                className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div className="flex items-center gap-3">
                                    <div
                                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F3EFEA] text-[#6B2D1A]"
                                    >
                                        <FiFileText size={19} />
                                    </div>

                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-base font-bold text-slate-800">
                                                {topPayslip.month}
                                            </h3>

                                            <StatusBadge
                                                status={topPayslip.status}
                                            />
                                        </div>

                                        <p className="mt-1 text-xs text-slate-400">
                                            Monthly salary statement
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 text-xs text-slate-400">
                                    <FiCalendar size={14} />

                                    <span>
                                        {topPayslip.generatedDate || "-"}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Card Body */}

                        <div className="p-5 sm:p-7">
                            <div
                                className="grid grid-cols-1 gap-5 xl:grid-cols-[1.2fr_1fr]"
                            >
                                {/* Net Pay */}

                                <div
                                    className="group relative overflow-hidden rounded-[22px] border border-[#DDE2DE] bg-[#F4F5F3] shadow-[0_10px_30px_rgba(25,35,30,0.06)] transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_16px_38px_rgba(25,35,30,0.10)]"
                                >
                                    {/* Left Accent Rail */}

                                    <div
                                        className="absolute left-0 top-0 h-full w-[4px] bg-[#596B5C] transition-all duration-300 group-hover:w-[6px]"
                                    />

                                    {/* Abstract Background Shape */}

                                    <div
                                        className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full border border-[#D5DAD6] transition-transform duration-700 ease-out group-hover:scale-110"
                                    />

                                    <div
                                        className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full border border-[#DEE2DF] transition-transform duration-700 group-hover:rotate-12"
                                    />

                                    {/* Soft Light */}

                                    <div
                                        className="pointer-events-none absolute right-10 top-8 h-20 w-20 rounded-full bg-white/70 blur-2xl transition-all duration-500 group-hover:bg-white"
                                    />

                                    {/* Content */}

                                    <div className="relative p-6 pl-7">

                                        {/* Top Row */}
                                        <div className="flex items-start justify-between">

                                            <div>

                                                <div className="flex items-center gap-2">

                                                    <span
                                                        className="h-1.5 w-1.5 rounded-full bg-[#596B5C]"
                                                    />

                                                    <p
                                                        className="text-[10px] font-semibold uppercase tracking-[0.13em] text-[#7B8780]"
                                                    >
                                                        Latest Net Pay
                                                    </p>

                                                </div>

                                                <p
                                                    className="mt-2 text-[12px] text-[#9AA39D]"
                                                >
                                                    {topPayslip.month} payroll
                                                </p>

                                            </div>

                                            {/* Floating Rupee Badge */}
                                            <div
                                                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#DCE1DD] bg-white text-[#53645A] shadow-[0_5px_14px_rgba(25,35,30,0.07)] transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_8px_18px_rgba(25,35,30,0.10)]"
                                            >
                                                <FaRupeeSign size={17} />
                                            </div>

                                        </div>

                                        {/* Salary */}

                                        <div className="mt-7">

                                            <p
                                                className="text-[42px] font-bold leading-none tracking-[-0.045em] text-[#18211C] sm:text-[46px]"
                                            >
                                                {currency(topPayslip.netPay)}
                                            </p>

                                            <div className="mt-3 flex items-center gap-2">

                                                <span
                                                    className="inline-flex h-5 items-center rounded-full border border-[#D7E2D7] bg-[#F1F6F1] px-2 text-[9px] font-semibold uppercase tracking-[0.07em] text-[#4D8B4F]"
                                                >
                                                    {topPayslip.status}
                                                </span>

                                                <span className="text-[11px] text-[#98A19B]">
                                                    After deductions
                                                </span>

                                            </div>

                                        </div>

                                        {/* Bottom Divider */}

                                        <div
                                            className="mt-7 h-px bg-[#DEE3DF]"
                                        />

                                        {/* Bottom Information Strip */}

                                        <div
                                            className="mt-4 flex items-center justify-between max-sm:gap-3"
                                        >

                                            {/* Pay Period */}
                                            <div>

                                                <p
                                                    className="text-[9px] font-medium uppercase tracking-[0.11em] text-[#9AA39D]"
                                                >
                                                    Pay Period
                                                </p>

                                                <p
                                                    className="mt-1 text-[13px] font-semibold text-[#303A34]"
                                                >
                                                    {topPayslip.payPeriod}
                                                </p>

                                            </div>

                                            {/* Payroll State */}
                                            <div
                                                className="flex items-center gap-2 rounded-full border border-[#E0E4E1] bg-white/70 px-3 py-2 max-sm:shrink-0"
                                            >

                                                <span
                                                    className="h-1.5 w-1.5 rounded-full bg-[#4D8B4F] shadow-[0_0_0_3px_rgba(77,139,79,0.10)]"
                                                />

                                                <span
                                                    className="text-[10px] font-semibold text-[#59665D]"
                                                >
                                                    Payroll {topPayslip.status}
                                                </span>

                                            </div>

                                        </div>

                                    </div>
                                </div>

                                {/* Breakdown */}

                                <div
                                    className="group relative overflow-hidden rounded-[22px] border border-slate-200 bg-[#FAFAFA] p-5 shadow-[0_6px_20px_rgba(15,23,42,0.03)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-slate-300 hover:bg-white hover:shadow-[0_14px_32px_rgba(15,23,42,0.07)]"
                                >
                                    {/* Subtle Decorative Glow */}
                                    <div
                                        className="pointer-events-none absolute -right-12 -top-12 h-28 w-28 rounded-full bg-slate-100/70 blur-2xl transition-all duration-500 group-hover:scale-125 group-hover:bg-slate-100"
                                    />

                                    <div className="relative">

                                        {/* Header */}
                                        <div className="flex items-center justify-between">

                                            <div>
                                                <p
                                                    className="text-sm font-bold text-slate-800 transition-colors duration-300 group-hover:text-slate-900"
                                                >
                                                    Salary Breakdown
                                                </p>

                                                <p className="mt-1 text-[11px] text-slate-400">
                                                    {topPayslip.month} payroll summary
                                                </p>
                                            </div>

                                            {/* Animated Rupee Icon */}
                                            <div
                                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-100 bg-white text-slate-400 shadow-sm transition-all duration-300 group-hover:-translate-y-0.5 group-hover:scale-105 group-hover:text-slate-600 group-hover:shadow-md"
                                            >
                                                <FaRupeeSign
                                                    size={16}
                                                    className="transition-transform duration-300 group-hover:scale-110"
                                                />
                                            </div>

                                        </div>

                                        {/* Salary Details */}
                                        <div className="mt-5 space-y-4">

                                            {topPayslip.details && (
                                                <BreakdownLines
                                                    title="Earnings"
                                                    lines={topPayslip.details.earnings}
                                                />
                                            )}

                                            {/* Gross Salary */}
                                            <div
                                                className="rounded-lg px-1 transition-all duration-300 hover:translate-x-1"
                                            >
                                                <SalaryRow
                                                    label="Gross Salary"
                                                    value={currency(
                                                        topPayslip.gross
                                                    )}
                                                    labelClass="font-semibold text-slate-700"
                                                />
                                            </div>

                                            {/* Divider */}
                                            <div
                                                className="h-px bg-slate-200 transition-all duration-300 group-hover:bg-slate-300"
                                            />

                                            {topPayslip.details && (
                                                <BreakdownLines
                                                    title="Deductions"
                                                    lines={topPayslip.details.deductions}
                                                    prefix="- "
                                                    valueClass="text-[#6B2D1A]"
                                                />
                                            )}

                                            {/* Total Deductions */}
                                            <div
                                                className="rounded-lg px-1 transition-all duration-300 hover:translate-x-1"
                                            >
                                                <SalaryRow
                                                    label="Total Deductions"
                                                    labelClass="font-semibold text-slate-700"
                                                    value={`- ${currency(
                                                        topPayslip.deductions
                                                    )}`}
                                                    valueClass="text-[#6B2D1A]"
                                                />
                                            </div>

                                            {topPayslip.details?.loss_of_pay && (
                                                <div className="rounded-lg px-1">
                                                    <SalaryRow
                                                        label={`Loss of Pay (${topPayslip.details.loss_of_pay.days} days)`}
                                                        value={currency(
                                                            topPayslip.details.loss_of_pay.amount
                                                        )}
                                                    />
                                                </div>
                                            )}

                                            {/* Divider */}
                                            <div
                                                className="h-px bg-slate-200 transition-all duration-300 group-hover:bg-slate-300"
                                            />

                                            {/* Net Pay */}
                                            <div
                                                className="relative overflow-hidden rounded-xl px-2 py-2 transition-all duration-300 hover:bg-[#F4F7F3]"
                                            >
                                                {/* Small Animated Highlight */}
                                                <div
                                                    className="pointer-events-none absolute -left-10 top-0 h-full w-8 rotate-[15deg] bg-white/70 opacity-0 transition-all duration-700 group-hover:left-[110%] group-hover:opacity-100"
                                                />

                                                <div className="relative">
                                                    <SalaryRow
                                                        label="Net Pay"
                                                        value={currency(
                                                            topPayslip.netPay
                                                        )}
                                                        labelClass="font-semibold text-slate-700"
                                                        valueClass="font-bold text-[#4D8B4F]"
                                                    />
                                                </div>
                                            </div>

                                        </div>

                                    </div>
                                </div>
                            </div>

                            {/* Employee Information */}

                            <div className="mt-7 border-t border-slate-100 pt-6">
                                <div className="mb-4">
                                    <p className="text-sm font-bold text-slate-800">
                                        Employee Information
                                    </p>

                                    <p className="mt-1 text-[11px] text-slate-400">
                                        Details associated with this payslip
                                    </p>
                                </div>

                                <div
                                    className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
                                >
                                    <InfoItem
                                        label="Employee"
                                        value={employee.name}
                                        icon={<FiUser size={15} />}
                                    />

                                    <InfoItem
                                        label="Employee ID"
                                        value={employee.id}
                                        icon={<FiCreditCard size={15} />}
                                    />

                                    <InfoItem
                                        label="Designation"
                                        value={employee.designation}
                                        icon={<FiUser size={15} />}
                                    />
                                </div>
                            </div>

                            {/* Actions */}

                            <div
                                className="mt-6 flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end"
                            >
                                <button
                                    type="button"
                                    onClick={() =>
                                        setSelectedPayslip(topPayslip)
                                    }
                                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 hover:shadow-md"
                                >
                                    <FiEye size={16} />
                                    View Details
                                </button>

                                {/* Real Pdf Component */}

                                <PayslipPDF
                                    {...getPdfProps(topPayslip, employee)}
                                    onError={showDownloadError}
                                    className="inline-flex h-auto w-auto items-center justify-center gap-2 rounded-xl border-0 bg-[#4D8B4F] px-5 py-3 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(77,139,79,0.18)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#417543] hover:shadow-[0_9px_22px_rgba(77,139,79,0.22)]"
                                />
                            </div>
                        </div>
                    </div>
                    )}
                </section>

                {/* Previous Payslips */}

                <section ref={previousSection} className="mt-8 scroll-mt-4 max-md:scroll-mt-18">
                    <SectionHeading
                        eyebrow="Salary History"
                        title="Previous Payslips"
                        rightContent={
                            <div className="hidden text-right sm:block">
                                <p className="text-[11px] text-slate-400">
                                    Total available
                                </p>

                                <p className="mt-0.5 text-sm font-bold text-slate-700">
                                    {currency(data.totalNetPay)}
                                </p>
                            </div>
                        }
                    />
                    <div
                        className="overflow-hidden rounded-[26px] border border-slate-200 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.045)]"
                    >
                        {/* Table Header */}
                        <div className="hidden grid-cols-[1.3fr_1fr_1.2fr_auto] items-center gap-4 border-b border-slate-100 bg-[#FAFAFA] px-6 py-4 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400 lg:grid">
                            <span>Pay Period</span>

                            <span>Gross Salary</span>

                            <span>Net Pay</span>

                            <span>Action</span>
                        </div>
                        <div className="divide-y divide-slate-100">
                            {previousPayslips.length === 0 ? (
                                <div className="px-6 py-10 text-center">
                                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2F7F2] text-[#4D8B4F]">
                                        <FiFileText size={17} />
                                    </div>
                                    <p className="mt-3 text-sm font-semibold text-slate-700">
                                        No previous payslips
                                    </p>
                                    <p className="mt-1 text-[11px] text-slate-400">
                                        {appliedSearch || selectedMonth
                                            ? "Try changing your search or filters."
                                            : `There are no earlier payslips for ${selectedYear}.`}
                                    </p>
                                </div>
                            ) : (
                                previousPayslips.map((payslip) => (
                                    <div
                                        key={payslip.id}
                                        className="group px-5 py-5 transition duration-200 hover:bg-[#FCFCFB] sm:px-6"
                                    >
                                        <div
                                            className="flex flex-col gap-5 lg:grid lg:grid-cols-[1.5fr_1fr_1fr_auto] lg:items-center lg:gap-4"
                                        >
                                            {/* Month */}

                                            <div className="flex items-center gap-3">
                                                <div
                                                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E4EADF] bg-[#F3F7F3] text-xs font-bold tracking-wide text-[#4D8B4F]"
                                                >
                                                    {payslip.shortMonth}
                                                </div>

                                                <div>
                                                    <p className="text-sm font-bold text-slate-800">
                                                        {payslip.month}
                                                    </p>

                                                    <p className="mt-1 text-[11px] text-slate-400">
                                                        {payslip.generatedDate &&
                                                            `Generated ${payslip.generatedDate}`}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Gross */}

                                            <div>
                                                <p className="text-[10px] uppercase tracking-wide text-slate-400 lg:hidden">
                                                    Gross Salary
                                                </p>

                                                <p className="mt-1 text-sm font-semibold text-slate-700 lg:mt-0">
                                                    {currency(payslip.gross)}
                                                </p>
                                            </div>

                                            {/* Net */}

                                            <div>
                                                <p className="text-[10px] uppercase tracking-wide text-slate-400 lg:hidden">
                                                    Net Pay
                                                </p>

                                                <p className="mt-1 text-sm font-bold text-slate-800 lg:mt-0">
                                                    {currency(payslip.netPay)}
                                                </p>
                                            </div>

                                            {/* Actions */}

                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setSelectedPayslip(
                                                            payslip
                                                        )
                                                    }
                                                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition duration-200 hover:border-slate-300 hover:bg-slate-50 hover:shadow-md lg:flex-none"
                                                >
                                                    <FiEye size={14} />
                                                    View
                                                </button>

                                                {/* Real Pdf Download */}

                                                <PayslipPDF
                                                    {...getPdfProps(payslip, employee)}
                                                    onError={showDownloadError}
                                                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D8E7D8] bg-[#F2F7F2] text-[#4D8B4F] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-[#E8F1E8] hover:shadow-md"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </section>

                {/* Information Note */}

                <div
                    className="mt-6 flex flex-col gap-3 rounded-2xl border border-[#E6E0DA] bg-[#FBF9F7] p-4 sm:flex-row sm:items-center"
                >
                    <div
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEE8E2] text-[#6B2D1A]"
                    >
                        <FiClock size={16} />
                    </div>

                    <div>
                        <p className="text-xs font-semibold text-slate-700">
                            Payslip availability
                        </p>

                        <p className="mt-0.5 text-[11px] leading-5 text-slate-500">
                            {data.note}
                        </p>
                    </div>
                </div>
                </>
                )}
            </main>

            {/* View Payslip Modal */}

            {selectedPayslip && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1814]/45 p-4 backdrop-blur-md"
                    onClick={() => setSelectedPayslip(null)}
                >
                    <div
                        className="max-h-[90vh] w-full max-w-2xl overflow-hidden max-sm:flex max-sm:max-h-[90dvh] max-sm:flex-col rounded-[26px] border border-white/70 bg-white shadow-[0_30px_80px_rgba(0,0,0,0.20)]"
                        onClick={(event) => event.stopPropagation()}
                    >
                        {/* Modal Header */}

                        <div
                            className="flex items-center justify-between border-b border-slate-100 px-5 py-5 sm:px-7"
                        >
                            <div className="flex items-center gap-3">
                                <div
                                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F3EFEA] text-[#6B2D1A]"
                                >
                                    <FiFileText size={19} />
                                </div>

                                <div>
                                    <h2 className="text-base font-bold text-slate-800">
                                        Payslip Details
                                    </h2>

                                    <p className="mt-1 text-xs text-slate-400">
                                        {employee.name} ·{" "}
                                        {selectedPayslip.month}
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSelectedPayslip(null)}
                                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition duration-200 hover:bg-slate-100 hover:text-slate-700"
                            >
                                <FiX size={18} />
                            </button>
                        </div>

                        {/* Modal Body */}

                        <div
                            className="max-h-[calc(90vh-170px)] overflow-y-auto p-5 max-sm:max-h-none max-sm:min-h-0 max-sm:flex-1 sm:p-7"
                        >
                            <div
                                className="relative overflow-hidden rounded-[22px] bg-[#2F241C] p-6 text-white"
                            >
                                <div
                                    className="absolute -right-10 -top-10 h-32 w-32 rounded-full border border-white/[0.06]"
                                />

                                <div className="relative">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/45">
                                            Net Pay
                                        </p>

                                        <FaRupeeSign
                                            size={19}
                                            className="text-[#EADBC8]"
                                        />
                                    </div>

                                    <p className="mt-3 text-3xl font-bold">
                                        {currency(selectedPayslip.netPay)}
                                    </p>

                                    <div className="mt-4 flex items-center gap-2">
                                        <span className="h-2 w-2 rounded-full bg-[#A7D98E]" />

                                        <span className="text-xs text-white/55">
                                            {selectedPayslip.status}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <ModalStat
                                    label="Gross Salary"
                                    value={currency(
                                        selectedPayslip.gross
                                    )}
                                />

                                {/* Not returned by the API for previous payslips */}

                                {selectedPayslip.deductions !== undefined && (
                                    <ModalStat
                                        label="Deductions"
                                        value={currency(
                                            selectedPayslip.deductions
                                        )}
                                    />
                                )}

                                {selectedPayslip.workingDays !== undefined && (
                                    <ModalStat
                                        label="Working Days"
                                        value={selectedPayslip.workingDays}
                                    />
                                )}

                                {selectedPayslip.paidDays !== undefined && (
                                    <ModalStat
                                        label="Paid Days"
                                        value={selectedPayslip.paidDays}
                                    />
                                )}
                            </div>

                            {selectedPayslip.details && (
                                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    <SalaryLines
                                        title="Earnings"
                                        lines={selectedPayslip.details.earnings}
                                        totalLabel="Gross Salary"
                                        total={selectedPayslip.gross}
                                    />

                                    <SalaryLines
                                        title="Deductions"
                                        lines={selectedPayslip.details.deductions}
                                        totalLabel="Total Deductions"
                                        total={selectedPayslip.deductions}
                                    />

                                    <ModalStat
                                        label="Fixed Gross"
                                        value={currency(
                                            selectedPayslip.details.fixed_gross
                                        )}
                                    />

                                    <ModalStat
                                        label="Loss of Pay"
                                        value={currency(
                                            selectedPayslip.details.loss_of_pay?.amount
                                        )}
                                    />
                                </div>
                            )}

                            {selectedPayslip.details && (
                                <div className="mt-5 rounded-[22px] border border-slate-200 bg-[#FAFAFA] p-5">
                                    <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
                                        Attendance
                                    </p>

                                    <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
                                        {ATTENDANCE_FIELDS.map(([key, label]) => (
                                            <DetailRow
                                                key={key}
                                                label={label}
                                                value={
                                                    selectedPayslip.details
                                                        .attendance[key]
                                                }
                                            />
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div
                                className="mt-5 rounded-[22px] border border-slate-200 bg-[#FAFAFA] p-5"
                            >
                                <p
                                    className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400"
                                >
                                    Employee Details
                                </p>

                                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <DetailRow
                                        label="Employee Name"
                                        value={employee.name}
                                    />

                                    <DetailRow
                                        label="Employee ID"
                                        value={employee.id}
                                    />

                                    <DetailRow
                                        label="Designation"
                                        value={employee.designation}
                                    />

                                    {selectedPayslip.details && (
                                        <>
                                            <DetailRow
                                                label="Joining Date"
                                                value={
                                                    formatDate(
                                                        selectedPayslip.details
                                                            .joining_date
                                                    ) || "-"
                                                }
                                            />

                                            <DetailRow
                                                label="Finalized By"
                                                value={
                                                    selectedPayslip.details
                                                        .finalized_by || "-"
                                                }
                                            />

                                            <DetailRow
                                                label="Finalized On"
                                                value={
                                                    formatDate(
                                                        selectedPayslip.details
                                                            .finalized_at
                                                    ) || "-"
                                                }
                                            />
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer */}

                        <div
                            className="flex flex-col-reverse gap-2 border-t border-slate-100 px-5 py-4 sm:flex-row sm:justify-end sm:px-7"
                        >
                            <button
                                type="button"
                                onClick={() => setSelectedPayslip(null)}
                                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition duration-200 hover:bg-slate-50 hover:shadow-md"
                            >
                                Close
                            </button>

                            {/* Real Pdf Download In Modal */}

                            <PayslipPDF
                                {...getPdfProps(selectedPayslip, employee)}
                                onError={showDownloadError}
                                className="inline-flex items-center justify-center gap-2 rounded-xl border-0 bg-[#4D8B4F] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_6px_18px_rgba(77,139,79,0.18)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#417543]"
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

// Earning Or Deduction Lines

const SalaryLines = ({ title, lines, totalLabel, total }) => {
    return (
        <div className="flex flex-col rounded-[22px] border border-slate-200 bg-white p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
                {title}
            </p>

            <div className="mb-3 mt-4 space-y-3">
                {lines.map((line, index) => (
                    <div
                        key={`${line.label}-${index}`}
                        className="flex items-start justify-between gap-3 text-sm text-slate-600"
                    >
                        <span className="min-w-0 break-words">{line.label}</span>

                        <span className="shrink-0">{currency(line.amount)}</span>
                    </div>
                ))}
            </div>

            <div className="mt-auto flex items-start justify-between gap-3 border-t border-slate-100 pt-3 text-sm font-bold text-slate-900">
                <span>{totalLabel}</span>

                <span className="shrink-0">{currency(total)}</span>
            </div>
        </div>
    );
};

// Empty State

const EmptyState = ({ icon, title, message, action }) => {
    return (
        <div
            className="rounded-[26px] border border-slate-200 bg-white px-6 py-14 text-center shadow-[0_8px_30px_rgba(15,23,42,0.045)]"
        >
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#F2F7F2] text-[#4D8B4F]">
                {icon}
            </div>

            <p className="mt-3 text-sm font-semibold text-slate-700">
                {title}
            </p>

            <p className="mt-1 text-xs text-slate-500">
                {message}
            </p>

            {action}
        </div>
    );
};

// Loading placeholder with the same layout as the page

const PayslipsSkeleton = () => {
    return (
        <div className="animate-pulse" aria-hidden="true">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: 4 }, (_, index) => (
                    <div
                        key={index}
                        className="h-[126px] rounded-[22px] bg-slate-200"
                    />
                ))}
            </div>

            <div className="mt-8 h-11 w-48 rounded-xl bg-slate-200" />
            <div className="mt-4 h-[560px] rounded-[26px] bg-slate-200" />
            <div className="mt-8 h-11 w-48 rounded-xl bg-slate-200" />
            <div className="mt-4 h-64 rounded-[26px] bg-slate-200" />
        </div>
    );
};

// Summary Card

const SummaryCard = ({
    label,
    value,
    description,
    icon,
    iconClass,
    status = false,
}) => {
    return (
        <div
            className="group rounded-[22px] border border-slate-200 bg-white p-5 shadow-[0_5px_20px_rgba(15,23,42,0.035)] transition duration-300 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_12px_30px_rgba(15,23,42,0.07)]"
        >
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-slate-400">
                        {label}
                    </p>

                    <p
                        className={`
                            mt-2
                            font-bold
                            tracking-tight
                            ${status
                                ? "text-lg text-slate-800"
                                : "text-2xl text-slate-800"
                            }
                        `}
                    >
                        {value}
                    </p>
                </div>

                <div
                    className={`
                        flex
                        h-10
                        w-10
                        items-center
                        justify-center
                        rounded-xl
                        ${iconClass}
                    `}
                >
                    {icon}
                </div>
            </div>

            {status ? (
                <div className="mt-5 flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#4D8B4F]" />

                    <span className="text-[11px] text-slate-400">
                        {description}
                    </span>
                </div>
            ) : (
                <p className="mt-5 text-[11px] text-slate-400">
                    {description}
                </p>
            )}
        </div>
    );
};

// Section Heading

const SectionHeading = ({
    eyebrow,
    title,
    rightContent,
}) => {
    return (
        <div className="mb-4 flex items-end justify-between">
            <div>
                <p
                    className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#4D8B4F]"
                >
                    {eyebrow}
                </p>

                <h2
                    className="mt-1 text-xl font-bold tracking-tight text-[#2F241C]"
                >
                    {title}
                </h2>
            </div>

            {rightContent}
        </div>
    );
};

// Status Badge

const StatusBadge = ({ status }) => {
    return (
        <span
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8E7D8] bg-[#F2F7F2] px-2.5 py-1.5 text-[10px] font-bold text-[#4D8B4F]"
        >
            <FiCheckCircle size={11} />

            {status}
        </span>
    );
};

// Salary Row

// One row for each earning or deduction, for example Basic Salary or PF.
const BreakdownLines = ({ title, lines, prefix = "", valueClass }) => {
    if (!lines.length) return null;

    return (
        <div className="space-y-2.5 px-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                {title}
            </p>

            {lines.map((line, index) => (
                <SalaryRow
                    key={`${line.label}-${index}`}
                    label={line.label}
                    value={`${prefix}${currency(line.amount)}`}
                    valueClass={valueClass}
                />
            ))}
        </div>
    );
};

const SalaryRow = ({
    label,
    value,
    labelClass = "text-slate-500",
    valueClass = "text-slate-800",
}) => {
    return (
        <div className="flex items-center justify-between gap-4">
            <span className={`text-xs ${labelClass}`}>
                {label}
            </span>

            <span
                className={`text-sm font-semibold ${valueClass}`}
            >
                {value}
            </span>
        </div>
    );
};

// Info Item

const InfoItem = ({
    label,
    value,
    icon,
}) => {
    return (
        <div
            className="flex items-center gap-3 rounded-xl border border-slate-100 bg-[#FAFAFA] px-4 py-3 transition duration-200 hover:border-slate-200 hover:bg-white"
        >
            <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-400 shadow-sm"
            >
                {icon}
            </div>

            <div className="min-w-0">
                <p
                    className="text-[10px] font-bold uppercase tracking-wide text-slate-400"
                >
                    {label}
                </p>

                <p className="mt-1 truncate text-xs font-semibold text-slate-700">
                    {value}
                </p>
            </div>
        </div>
    );
};

// Modal Stat

const ModalStat = ({
    label,
    value,
}) => {
    return (
        <div
            className="rounded-2xl border border-slate-200 bg-[#FAFAFA] p-4 transition duration-200 hover:bg-white hover:shadow-sm"
        >
            <p className="text-[11px] text-slate-400">
                {label}
            </p>

            <p className="mt-1 text-base font-bold text-slate-800">
                {value}
            </p>
        </div>
    );
};

// Detail Row

const DetailRow = ({
    label,
    value,
}) => {
    return (
        <div>
            <p
                className="text-[10px] font-bold uppercase tracking-wide text-slate-400"
            >
                {label}
            </p>

            <p className="mt-1 text-sm font-semibold text-slate-700">
                {value}
            </p>
        </div>
    );
};

export default EmployeePayslips;

