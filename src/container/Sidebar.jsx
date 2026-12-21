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

// Each dashboard has its own sidebar, so the open state is kept for the tab.
const SIDEBAR_KEY = "msspathway.sidebarOpen";

const getSavedOpen = () => {
    try {
        return sessionStorage.getItem(SIDEBAR_KEY) === "true";
    } catch {
        return false;
    }
};

function Sidebar({ children }) {
    const navigate = useNavigate();

    const role = getUserRole();
    const employee_id = getEmployeeId();

    const [openSidebar, setOpenSidebar] = useState(getSavedOpen);

    const toggleSidebar = () => {
        const nextOpen = !openSidebar;

        setOpenSidebar(nextOpen);

        try {
            sessionStorage.setItem(SIDEBAR_KEY, String(nextOpen));
        } catch {
            // The sidebar still works without saved state.
        }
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
    return (
        <div className="flex min-h-screen">

            {/* SIDEBAR */}
            <div
                className={`
                    fixed top-0 left-0 h-screen z-40
                    bg-[#301E0F] text-white
                    transition-all duration-300
                    ${openSidebar ? "w-64" : "w-20"}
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
                        className={`flex items-center ${openSidebar ? "gap-3" : "justify-center"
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
                                    {role === "employee"
                                        ? "Employee Dashboard"
                                        : role === "admin"
                                            ? "Admin Dashboard"
                                            : role === "super admin"
                                                ? "Super Admin Dashboard"
                                                : role === "hr"
                                                    ? "HR Dashboard"
                                                    : "Dashboard"}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* MENU */}
                    <nav className="space-y-2 flex-1">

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

                                {openSidebar && (
                                    <span>My Profile</span>
                                )}
                            </NavLink>
                        )}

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

                                {openSidebar && (
                                    <span>Clients</span>
                                )}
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

                                {openSidebar && (
                                    <span>Job Openings</span>
                                )}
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

                                {openSidebar && (
                                    <span>Work Approval</span>
                                )}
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

                            {openSidebar && (
                                <span>Timesheet</span>
                            )}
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

                                {openSidebar && (
                                    <span>Payslips</span>
                                )}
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

                                {openSidebar && (
                                    <span>Employee</span>
                                )}
                            </NavLink>
                        )}

                        {/* HR DASHBOARD */}
                        {(role === "hr" || role === "super admin") && (
                            <NavLink
                                to={
                                    role === "super admin"
                                        ? "/super-admin-dashboard/hr-dashboard/dashboard"
                                        : "/hr-dashboard/dashboard"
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
                                <FiGrid size={20} />

                                {openSidebar && (
                                    <span>HR Dashboard</span>
                                )}
                            </NavLink>
                        )}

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

                                {openSidebar && (
                                    <span>Leave Management</span>
                                )}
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

                                {openSidebar && (
                                    <span>Payroll</span>
                                )}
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

                                {openSidebar && (
                                    <span>Reports</span>
                                )}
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

                        {openSidebar && (
                            <span>Logout</span>
                        )}
                    </button>

                    <p className="text-center text-sm text-gray-300 mt-4 mb-4">
                        &copy; {new Date().getFullYear()} version 1.0.1
                    </p>

                </div>
            </div>

            {/* PAGE CONTENT */}
            <div
                className={`
                    flex-1 h-screen overflow-y-auto
                    transition-all duration-300
                    ${openSidebar ? "ml-64" : "ml-20"}
                `}
            >
                {children}
            </div>

        </div>
    );
}

export default Sidebar;
