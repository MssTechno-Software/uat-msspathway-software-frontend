import {
  useParams,
  useNavigate,
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import {
  FiFileText,
  FiKey,
  FiBarChart2,
  FiUser,
  FiGrid,
  FiArrowLeft,
  FiChevronLeft,
  FiChevronRight,
  FiCalendar,
  FiBriefcase,
} from "react-icons/fi";

import { useState, useEffect } from "react";
import { getUserRole } from "../services/authSession";
import MobileHeader from "../container/MobileHeader";

function ClientLayout() {
  const { client_id } = useParams();
  const [openSidebar, setOpenSidebar] = useState(false);
  // Phone menu, opened from the top header.
  const [mobileOpen, setMobileOpen] = useState(false);

  // On the narrow tablet sidebar only the icons are visible.
  const labelClass = openSidebar ? "" : "md:sr-only";

  // Phone and tablet: the menu covers the page, so it closes after use.
  const closeMenu = () => {
    setMobileOpen(false);

    if (window.innerWidth < 1024) setOpenSidebar(false);
  };
  const navigate = useNavigate();
  const location = useLocation();
  const role = getUserRole();
  const isActive = (path) => location.pathname.includes(path);

  const clientName =
    location.state?.clientName ||
    localStorage.getItem(`clientName_${client_id}`) ||
    "";

  useEffect(() => {
    if (location.state?.clientName) {
      localStorage.setItem(
        `clientName_${client_id}`,
        location.state.clientName
      );
    }
  }, [location.state?.clientName, client_id]);

  const handleBack = () => {
    navigate(
      role === "business development executive"
        ? "/bde-dashboard/clients"
        : "/dashboard/clients"
    );
  };

  // Block employee users
  if (role === "employee") {
    return <Navigate to="/employee-dashboard" replace />;
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <MobileHeader
        start={
          <button
            type="button"
            onClick={handleBack}
            className="flex h-11 w-9 shrink-0 items-center justify-center cursor-pointer"
            aria-label="Back to clients"
          >
            <FiArrowLeft size={20} />
          </button>
        }
        title={clientName || "Client"}
        subtitle="Client Dashboard"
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
          fixed
          z-40
          bg-[#301E0F]
          text-white
          flex flex-col justify-between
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
          onClick={() => setOpenSidebar(!openSidebar)}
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
          aria-label={openSidebar ? "Collapse sidebar" : "Expand sidebar"}
        >
          {openSidebar ? (
            <FiChevronLeft size={20} />
          ) : (
            <FiChevronRight size={20} />
          )}
        </button>

        <div>
          {/* HEADER */}
          <div className="px-4 py-6 border-b border-white/10 max-md:hidden">
            <div className="flex items-center gap-3">
              {/* BACK BUTTON */}
              <button
                onClick={handleBack}
                className="
                  flex items-center justify-center
                  w-10 h-10
                  cursor-pointer hover:text-gray-300
                  transition-all duration-200
                "
                aria-label="Back to clients"
              >
                <FiArrowLeft size={20} />
              </button>

              {openSidebar && (
                <div className="min-w-0">
                  <h1 className="text-2xl font-semibold truncate">
                    {clientName}
                  </h1>
                  <p className="text-md text-gray-300">Client Dashboard</p>
                </div>
              )}
            </div>
          </div>

          {/* MENU */}
          <div onClick={closeMenu} className="mt-4 space-y-1 max-md:mb-4">
            {/* CLIENT PROFILE */}
            <div
              onClick={() => navigate(`/clients/${client_id}`)}
              className={`
                flex items-center gap-3 px-6 py-3 cursor-pointer
                ${!location.pathname.includes("applications") &&
                  !location.pathname.includes("credentials") &&
                  !location.pathname.includes("reports") &&
                  !location.pathname.includes("schedule-interview") &&
                  !location.pathname.includes("overview") &&
                  !location.pathname.includes("jobopenings")
                  ? "border-l-4 border-green-800 bg-white/10"
                  : "hover:bg-white/10"
                }
              `}
            >
              <FiUser size={20} />
              <span className={labelClass}>Client Profile</span>
            </div>

            {/* APPLICATIONS */}
            <div
              onClick={() =>
                navigate(`/clients/${client_id}/applications`, {
                  state: { clientName },
                })
              }
              className={`
                flex items-center gap-3 px-6 py-3 cursor-pointer
                ${isActive("applications")
                  ? "border-l-4 border-green-800 bg-white/10"
                  : "hover:bg-white/10"
                }
              `}
            >
              <FiFileText size={20} />
              <span className={labelClass}>Applications</span>
            </div>

            {/* CREDENTIALS */}
            <div
              onClick={() =>
                navigate(`/clients/${client_id}/credentials`, {
                  state: { clientName },
                })
              }
              className={`
                flex items-center gap-3 px-6 py-3 cursor-pointer
                ${isActive("credentials")
                  ? "border-l-4 border-green-800 bg-white/10"
                  : "hover:bg-white/10"
                }
              `}
            >
              <FiKey size={20} />
              <span className={labelClass}>Credentials</span>
            </div>

            {/* REPORTS */}
            <div
              onClick={() =>
                navigate(`/clients/${client_id}/reports`, {
                  state: { clientName },
                })
              }
              className={`
                flex items-center gap-3 px-6 py-3 cursor-pointer
                ${isActive("reports")
                  ? "border-l-4 border-green-800 bg-white/10"
                  : "hover:bg-white/10"
                }
              `}
            >
              <FiBarChart2 size={20} />
              <span className={labelClass}>Reports</span>
            </div>

            {/* SCHEDULE INTERVIEW */}
            <div
              onClick={() =>
                navigate(`/clients/${client_id}/schedule-interview`, {
                  state: { clientName },
                })
              }
              className={`
                flex items-center gap-3 px-6 py-3 cursor-pointer
                ${isActive("schedule-interview")
                  ? "border-l-4 border-green-800 bg-white/10"
                  : "hover:bg-white/10"
                }
              `}
            >
              <FiCalendar size={20} />
              <span className={labelClass}>Schedule Interview</span>
            </div>

            {/* OVERVIEW */}
            <div
              onClick={() =>
                navigate(`/clients/${client_id}/overview`, {
                  state: { clientName },
                })
              }
              className={`
                flex items-center gap-3 px-6 py-3 cursor-pointer
                ${isActive("overview")
                  ? "border-l-4 border-green-800 bg-white/10"
                  : "hover:bg-white/10"
                }
              `}
            >
              <FiGrid size={20} />
              <span className={labelClass}>Overview</span>
            </div>

            {/* JOB OPENINGS */}
            <div
              onClick={() =>
                navigate(`/clients/${client_id}/jobopenings`, {
                  state: { clientName },
                })
              }
              className={`
                flex items-center gap-3 px-6 py-3 cursor-pointer
                ${isActive("jobopenings")
                  ? "border-l-4 border-green-800 bg-white/10"
                  : "hover:bg-white/10"
                }
              `}
            >
              <FiBriefcase size={20} />
              <span className={labelClass}>Job Openings</span>
            </div>
          </div>
        </div>
      </div>

      {/* PAGE CONTENT */}
      <div
        className={`
          flex-1
          min-w-0
          overflow-y-auto
          p-3 md:p-6
          transition-all duration-300
          max-md:mt-14 max-md:h-[calc(100dvh-3.5rem)]
          md:h-screen md:ml-20
          ${openSidebar ? "lg:ml-64" : ""}
        `}
      >
        <Outlet />
      </div>
    </div>
  );
}

export default ClientLayout;
