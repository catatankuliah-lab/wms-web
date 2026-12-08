import { createContext, useMemo, useState } from "react";
import {
  ALLOWED_WRMS_ROLES,
  ROLE_BASE_PATHS,
  getWrmsDashboardPath,
  getWrmsPermissions,
  normalizeWrmsRole
} from "../utils/permissions";

/* eslint-disable react-refresh/only-export-components */
export const AuthContext = createContext();

export {
  ALLOWED_WRMS_ROLES,
  ROLE_BASE_PATHS,
  getWrmsDashboardPath,
  normalizeWrmsRole
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem("jwt_token");
    const role = normalizeWrmsRole(localStorage.getItem("user_role"));
    const nama = localStorage.getItem("user_name") || "";
    const username = localStorage.getItem("user_username") || "";
    const email = localStorage.getItem("user_email") || "";
    const id = localStorage.getItem("user_id") || "";
    const assigned_complex_id =
      localStorage.getItem("assigned_complex_id") || null;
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

  const permissions = useMemo(() => getWrmsPermissions(user), [user]);

  return (
    <AuthContext.Provider value={{ user, setUser, loading, logout, permissions }}>
      {children}
    </AuthContext.Provider>
  );
};