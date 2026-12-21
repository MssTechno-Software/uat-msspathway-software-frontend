import { Routes, Route, Navigate } from "react-router-dom";
import Sidebar from "../container/Sidebar";

import HRDashboardPage from "./HRDashboardPage";
import HRLeaveManagement from "./HRLeaveManagement";
import HRPayroll from "./HRPayroll";
import HRReports from "./HRReports";
import EmployeePayslips from "./EmployeePayslips";

function HRDashboard() {
    return (
        <Sidebar>
            <Routes>

                <Route
                    path="/"
                    element={<Navigate to="dashboard" />}
                />

                <Route
                    path="dashboard"
                    element={<HRDashboardPage />}
                />

                <Route
                    path="leave-management"
                    element={<HRLeaveManagement />}
                />

                <Route
                    path="payroll"
                    element={<HRPayroll />}
                />

                <Route
                    path="reports"
                    element={<HRReports />}
                />

                {/* HR's own payslips, same page as the employee sidebar */}
                <Route
                    path="payslips"
                    element={
                        <div className="p-3">
                            <EmployeePayslips />
                        </div>
                    }
                />

            </Routes>
        </Sidebar>
    );
}

export default HRDashboard;