import { createContext, useState } from "react";

/* eslint-disable react-refresh/only-export-components */
export const AuthContext = createContext();

export const ALLOWED_WRMS_ROLES = [
  "SUPERADMIN",
  "COMPLEX_HEAD",
  "UNIT_HEAD",
  "QC_OFFICER",
  "WEIGH_CLERK",
  "SECURITY"
];

export const getWrmsDashboardPath = (role) => {
  const cleanRole = String(role || "").trim().toUpperCase();
  switch (cleanRole) {
    case "SUPERADMIN":
      return "/super-admin/dashboard";
    case "COMPLEX_HEAD":
    case "UNIT_HEAD":
    case "QC_OFFICER":
    case "WEIGH_CLERK":
    case "SECURITY":
      return "/super-admin/dashboard";
    default:
      return "/login";
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem("jwt_token");
    const role = String(localStorage.getItem("user_role") || "").trim().toUpperCase();
    const nama = localStorage.getItem("user_name") || "";
    const username = localStorage.getItem("user_username") || "";
    const email = localStorage.getItem("user_email") || "";
    const id = localStorage.getItem("user_id") || "";
    const assigned_complex_id = localStorage.getItem("assigned_complex_id") || null;
    const assigned_unit_id = localStorage.getItem("assigned_unit_id") || null;

    if (token && role && ALLOWED_WRMS_ROLES.includes(role)) {
      return {
        id,
        name: nama,
        nama,
        username,
        email,
        role,
        token,
        assigned_complex_id,
        assigned_unit_id
      };
    }

    if (role || token) {
      localStorage.removeItem("jwt_token");
      localStorage.removeItem("user_role");
      localStorage.removeItem("user_name");
      localStorage.removeItem("user_username");
      localStorage.removeItem("user_email");
      localStorage.removeItem("user_id");
      localStorage.removeItem("assigned_complex_id");
      localStorage.removeItem("assigned_unit_id");
    }

    return null;
  });

  const [loading] = useState(false);

  const logout = () => {
    localStorage.removeItem("jwt_token");
    localStorage.removeItem("user_role");
    localStorage.removeItem("user_name");
    localStorage.removeItem("user_username");
    localStorage.removeItem("user_email");
    localStorage.removeItem("user_id");
    localStorage.removeItem("assigned_complex_id");
    localStorage.removeItem("assigned_unit_id");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, logout }}>
      {children}
    </AuthContext.Provider>
  );
};