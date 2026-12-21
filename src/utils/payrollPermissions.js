import { getEmployeeId, getUserRole } from "../services/authSession";

const normalize = (value) => String(value ?? "").trim().toLowerCase();

/*
  Who may change a salary structure or payslip:
  - HR: every employee except themself. Their own payroll is view only
    and is managed by Super Admin.
  - Super Admin: everyone, including HR.
  This only controls the UI. The backend must enforce the same rule.
*/
export const canManagePayroll = (employeeCode) => {
  const role = normalize(getUserRole());
  const target = normalize(employeeCode);

  if (!target) return false;

  if (role === "hr") {
    const ownCode = normalize(getEmployeeId());

    // Without an employee ID, HR's own record cannot be recognized.
    return Boolean(ownCode) && ownCode !== target;
  }

  return role === "super admin" || role === "admin";
};
