import { NavLink, useNavigate } from "react-router-dom";

import {
    FiUsers,
    FiGrid,
    FiClock,
    FiUser,
    FiChevronLeft,
    FiChevronRight,
    FiLogOut,
    FiBriefcase,
    FiCheckSquare,
    FiCalendar,
    FiDollarSign,
    FiBarChart2
} from "react-icons/fi";

import {
    FaUserTie,
    FaRupeeSign
} from "react-icons/fa";

import { useState } from "react";
import api from "../api/axios";
import { clearAuthSession, getAccessToken, getEmployeeId, getUserRole } from "../services/authSession";
import MobileHeader from "./MobileHeader";

// Each dashboard has its own sidebar, so the open state is kept for the tab.
const SIDEBAR_KEY = "msspathway.sidebarOpen";

// Tailwind's lg breakpoint. Below it the open sidebar covers the page.
const isLaptop = () => window.innerWidth >= 1024;

const getSavedOpen = () => {
    try {
        return isLaptop() && sessionStorage.getItem(SIDEBAR_KEY) === "true";
    } catch {
        return false;
    }
};

function Sidebar({ children }) {
    const navigate = useNavigate();

    const role = getUserRole();
    const employee_id = getEmployeeId();

    const [openSidebar, setOpenSidebar] = useState(getSavedOpen);
    // Phone menu, opened from the top header.
    const [mobileOpen, setMobileOpen] = useState(false);

    // On the narrow tablet sidebar only the icons are visible.
    const labelClass = openSidebar ? "" : "md:sr-only";

    const toggleSidebar = () => {
        const nextOpen = !openSidebar;

        setOpenSidebar(nextOpen);

        try {
            sessionStorage.setItem(SIDEBAR_KEY, String(nextOpen));
        } catch {
            // The sidebar still works without saved state.
        }
    };

    // Phone and tablet: the menu covers the page, so it closes after use.
    const closeMenu = () => {
        setMobileOpen(false);

        if (!isLaptop()) setOpenSidebar(false);
    };

    const handleLogout = async () => {
        const token = getAccessToken();
        try {
            await api.post("/auth/logout", null, {
                headers: {
                    Authorization: token ? `Bearer ${token}` : "",
                    "Content-Type": "application/json",
                },
            });
        } catch {
            // Complete local logout even if the API request fails.
        } finally {
            clearAuthSession();
            navigate("/login");
        }
    };

    const dashboardTitle =
        role === "employee"
            ? "Employee Dashboard"
            : role === "admin"
                ? "Admin Dashboard"
                : role === "super admin"
                    ? "Super Admin Dashboard"
                    : role === "hr"
                        ? "HR Dashboard"
                        : "Dashboard";

    // HR sees this tab right after My Profile; super admin sees it with the other HR tabs.
    const hrDashboardLink = (
        <NavLink
            to={
                role === "super admin"
                    ? "/super-admin-dashboard/hr-dashboard"
                    : "/hr-dashboard"
            }
            // Highlight only on the dashboard itself, not on the pages under it.
            end
            className={({ isActive }) => `
                flex items-center gap-3
                px-4 py-3 rounded-xl
                transition-all duration-200
                ${isActive
                    ? "bg-green-800"
                    : "hover:bg-green-700"
                }
            `}
        >
            <FiGrid size={20} />

            <span className={labelClass}>HR Dashboard</span>
        </NavLink>
    );

    return (
        // The [&+div] rules make room for the phone header on pages that render
        // their content next to the sidebar instead of inside it.
        <div
            className="
                flex min-h-screen
                max-md:[&+div]:pt-17
                max-lg:[&+div]:min-w-0
            "
        >
            <MobileHeader
                start={
                    <img
                        src="/title_mss_logo.png"
                        alt="logo"
                        className="h-9 w-9 shrink-0 object-contain"
                    />
                }
                title="MSS Techno"
                subtitle={dashboardTitle}
                open={mobileOpen}
                onToggle={() => setMobileOpen(!mobileOpen)}
            />

            {/* BACKDROP: phone menu, or open sidebar on a tablet */}
            {(mobileOpen || openSidebar) && (
                <div
                    onClick={closeMenu}
                    className={`
                        fixed inset-0 z-35 bg-black/40 lg:hidden
                        ${mobileOpen ? "" : "max-md:hidden"}
                        ${openSidebar ? "" : "md:hidden"}
                    `}
                />
            )}

            {/* SIDEBAR: menu under the header on phones */}
            <div
                className={`
                    fixed z-40
                    bg-[#301E0F] text-white
                    transition-all duration-300
                    max-md:inset-x-0 max-md:top-14 max-md:max-h-[calc(100dvh-3.5rem)]
                    max-md:overflow-y-auto max-md:rounded-b-2xl max-md:shadow-xl
                    md:top-0 md:left-0 md:h-screen
                    ${mobileOpen
                        ? "max-md:animate-card-in"
                        : "max-md:hidden"
                    }
                    ${openSidebar ? "md:w-64" : "md:w-20"}
                `}
            >

                {/* TOGGLE BUTTON */}
                <button
                    onClick={toggleSidebar}
                    className="
                        absolute
                        top-5
                        -right-5
                        transition-all
                        bg-green-800
                        text-white
                        shadow-md
                        rounded-full
                        p-2
                        z-50
                        cursor-pointer
                        max-md:hidden
                    "
                >
                    {openSidebar ? (
                        <FiChevronLeft size={20} />
                    ) : (
                        <FiChevronRight size={20} />
                    )}
                </button>

                <div className="p-4 h-full flex flex-col">

                    {/* HEADER */}
                    {/* <div className="flex items-center gap-3 mb-10 border-b border-white/10 pb-6"> */}

                    {/* BACK BUTTON */}
                    {/* <button
                            onClick={handleBack}
                            className="
                                flex items-center justify-center
                                w-10 h-10
                                cursor-pointer hover:text-gray-300
                                transition-all duration-200
                            "
                        >
                            <FiArrowLeft size={20} />
                        </button> */}

                    <div
                        className={`flex items-center max-md:hidden ${openSidebar ? "gap-3" : "justify-center"
                            } mb-10 border-b border-white/10 pb-6`}
                    >
                        <img
                            src="/title_mss_logo.png"
                            alt="logo"
                            className="w-10 h-10 object-contain"
                        />

                        {openSidebar && (
                            <div>
                                <h2 className="text-2xl font-semibold">
                                    MSS Techno
                                </h2>

                                <p className="text-sm text-gray-300">
                                    {dashboardTitle}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* MENU */}
                    <nav
                        onClick={closeMenu}
                        className="space-y-2 flex-1 md:min-h-0 md:overflow-y-auto md:[scrollbar-width:none]"
                    >

                        {/* MY PROFILE */}
                        {role !== "super admin" && (
                            <NavLink
                                to={
                                    role === "employee"
                                        ? `/employee-dashboard/my-profile/${employee_id}`
                                        : `/dashboard/my-profile/${employee_id}`
                                }
                                className={({ isActive }) =>
                                    `
                                    flex items-center gap-3
                                    px-4 py-3 rounded-xl
                                    transition-all duration-200
                                    ${isActive
                                        ? "bg-green-800"
                                        : "hover:bg-green-700"
                                    }
                                    `
                                }
                            >
                                <FiUser size={20} />

                                <span className={labelClass}>My Profile</span>
                            </NavLink>
                        )}

                        {/* HR DASHBOARD (HR) */}
                        {role === "hr" && hrDashboardLink}

                        {/* CLIENTS */}
                        {role !== "hr" && (
                            <NavLink
                                to={
                                    role === "employee"
                                        ? "/employee-dashboard/clients"
                                        : "/dashboard/clients"
                                }
                                className={({ isActive }) =>
                                    `
                                    flex items-center gap-3
                                    px-4 py-3 rounded-xl
                                    transition-all duration-200
                                    ${isActive
                                        ? "bg-green-800"
                                        : "hover:bg-green-700"
                                    }
                                    `
                                }
                            >
                                <FiUsers size={20} />

                                <span className={labelClass}>Clients</span>
                            </NavLink>
                        )}

                        {/* JOB OPENINGS */}
                        {role !== "hr" && (
                            <NavLink
                                to={
                                    role === "employee"
                                        ? "/employee-dashboard/jobopenings"
                                        : "/dashboard/jobopenings"
                                }
                                className={({ isActive }) =>
                                    `
                                    flex items-center gap-3
                                    px-4 py-3 rounded-xl
                                    transition-all duration-200
                                    ${isActive
                                        ? "bg-green-800"
                                        : "hover:bg-green-700"
                                    }
                                    `
                                }
                            >
                                <FiBriefcase size={20} />

                                <span className={labelClass}>Job Openings</span>
                            </NavLink>
                        )}

                        {/* WORK APPROVAL */}
                        {(role === "admin" || role === "super admin") && (
                            <NavLink
                                to={
                                    role === "super admin"
                                        ? "/super-admin-dashboard/work-approval"
                                        : "/dashboard/work-approval"
                                }
                                className={({ isActive }) =>
                                    `
                                    flex items-center gap-3
                                    px-4 py-3 rounded-xl
                                    transition-all duration-200
                                    ${isActive
                                        ? "bg-green-800"
                                        : "hover:bg-green-700"
                                    }
                                    `
                                }
                            >
                                <FiCheckSquare size={20} />

                                <span className={labelClass}>Work Approval</span>
                            </NavLink>
                        )}
                        {/* TIMESHEET */}
                        <NavLink
                            to={
                                role === "employee"
                                    ? "/employee-dashboard/timesheet"
                                    : "/dashboard/timesheet"
                            }
                            className={({ isActive }) =>
                                `
                                flex items-center gap-3
                                px-4 py-3 rounded-xl
                                transition-all duration-200
                                ${isActive
                                    ? "bg-green-800"
                                    : "hover:bg-green-700"
                                }
                                `
                            }
                        >
                            <FiClock size={20} />

                            <span className={labelClass}>Timesheet</span>
                        </NavLink>

                        {/* PAYSLIPS */}
                        {(role === "employee" || role === "hr") && (
                            <NavLink
                                to={
                                    role === "hr"
                                        ? "/hr-dashboard/payslips"
                                        : "/employee-dashboard/payslips"
                                }
                                className={({ isActive }) =>
                                    `
                                  flex items-center gap-3
                                   px-4 py-3 rounded-xl
                                   transition-all duration-200
                                   ${isActive
                                        ? "bg-green-800"
                                        : "hover:bg-green-700"
                                    }
            `
                                }
                            >
                                < FaRupeeSign size={20} />

                                <span className={labelClass}>Payslips</span>
                            </NavLink>
                        )}

                        {/* EMPLOYEE */}
                        {role !== "employee" && (
                            <NavLink
                                to="/dashboard/employee"
                                className={({ isActive }) =>
                                    `
                                    flex items-center gap-3
                                    px-4 py-3 rounded-xl
                                    transition-all duration-200
                                    ${isActive
                                        ? "bg-green-800"
                                        : "hover:bg-green-700"
                                    }
                                    `
                                }
                            >
                                <FaUserTie size={20} />

                                <span className={labelClass}>Employee</span>
                            </NavLink>
                        )}

                        {/* HR DASHBOARD (SUPER ADMIN) */}
                        {role === "super admin" && hrDashboardLink}

                        {/* HR LEAVE MANAGEMENT */}
                        {(role === "hr" || role === "super admin") && (
                            <NavLink
                                to={
                                    role === "super admin"
                                        ? "/super-admin-dashboard/hr-dashboard/leave-management"
                                        : "/hr-dashboard/leave-management"
                                }
                                className={({ isActive }) => `
                                    flex items-center gap-3
                                    px-4 py-3 rounded-xl
                                    transition-all duration-200
                                    ${isActive
                                        ? "bg-green-800"
                                        : "hover:bg-green-700"
                                    }
                                `}
                            >
                                <FiCalendar size={20} />

                                <span className={labelClass}>Leave Management</span>
                            </NavLink>
                        )}

                        {/* HR PAYROLL */}
                        {(role === "hr" || role === "super admin") && (
                            <NavLink
                                to={
                                    role === "super admin"
                                        ? "/super-admin-dashboard/hr-dashboard/payroll"
                                        : "/hr-dashboard/payroll"
                                }
                                className={({ isActive }) => `
                                    flex items-center gap-3
                                    px-4 py-3 rounded-xl
                                    transition-all duration-200
                                    ${isActive
                                        ? "bg-green-800"
                                        : "hover:bg-green-700"
                                    }
                                `}
                            >
                                <FiDollarSign size={20} />

                                <span className={labelClass}>Payroll</span>
                            </NavLink>
                        )}

                        {/* HR REPORTS */}
                        {(role === "hr" || role === "super admin") && (
                            <NavLink
                                to={
                                    role === "super admin"
                                        ? "/super-admin-dashboard/hr-dashboard/reports"
                                        : "/hr-dashboard/reports"
                                }
                                className={({ isActive }) => `
                                    flex items-center gap-3
                                    px-4 py-3 rounded-xl
                                    transition-all duration-200
                                    ${isActive
                                        ? "bg-green-800"
                                        : "hover:bg-green-700"
                                    }
                                `}
                            >
                                <FiBarChart2 size={20} />

                                <span className={labelClass}>Reports</span>
                            </NavLink>
                        )}
                    </nav>

                    {/* LOGOUT BUTTON */}
                    <button
                        onClick={handleLogout}
                        className="
                            mt-6
                            flex items-center justify-center gap-3
                            w-full
                            px-4 py-3
                            rounded-xl
                            bg-green-800 hover:bg-green-700
                            transition-all duration-200 cursor-pointer
                        "
                    >
                        <FiLogOut size={20} />

                        <span className={labelClass}>Logout</span>
                    </button>

                    <p className="text-center text-sm text-gray-300 mt-4 mb-4">
                        &copy; {new Date().getFullYear()} version 1.0.1
                    </p>

                </div>
            </div>

            {/* PAGE CONTENT */}
            <div
                className={`
                    flex-1 min-w-0
                    transition-all duration-300
                    max-md:pt-14
                    md:h-screen md:overflow-y-auto md:ml-20
                    ${openSidebar ? "lg:ml-64" : ""}
                `}
            >
                {children}
            </div>

        </div>
    );
}

export default Sidebar;
