// src/components/layout/sidebar/Sidebar.jsx
import { Link, useLocation } from "react-router-dom";
import { useContext } from "react";
import { AuthContext } from "../../../context/AuthContext";
import SidebarContent from "./Sidebaritems";
import { Icon } from "@iconify/react";

const ROLE_BASE_PATHS = {
  SUPERADMIN: "/super-admin",
  COMPLEX_HEAD: "/complex-head",
  UNIT_HEAD: "/unit-head",
  QC_OFFICER: "/qc",
  WEIGH_CLERK: "/weigh-clerk",
  SECURITY: "/security",
};

const SidebarLayout = ({ onClose }) => {
  const location = useLocation();
  const pathname = location.pathname;
  const { user } = useContext(AuthContext);

  const currentRole = String(user?.role || "").trim().toUpperCase();
  const basePath = ROLE_BASE_PATHS[currentRole] || "";

  const filteredSidebarContent = SidebarContent.filter((section) =>
    section.roles?.map((r) => r.toUpperCase()).includes(currentRole)
  )
    .map((section) => ({
      ...section,
      children: section.children?.filter((item) =>
        item.roles
          ? item.roles.map((r) => r.toUpperCase()).includes(currentRole)
          : true
      ),
    }))
    .filter((section) => section.children?.length > 0);

  return (
    <div className="fixed left-0 top-0 h-screen w-[270px] bg-white dark:bg-card shadow-md z-[100] flex flex-col">
      {/* Logo */}
      <div className="px-4 h-[90px] flex justify-center items-center shrink-0">
        <img src="/images/logos/logopetropacific.png" alt="Logo" className="h-12" />
      </div>

      {/* Menu Container */}
      <div className="flex-1 overflow-y-auto custom-scroll w-full">
        <div className="px-4 pb-10 space-y-2">
          {filteredSidebarContent.map((section, idx) => (
            <div key={idx} className="mt-4">
              {section.heading && (
                <p className="px-4 text-xs font-bold text-slate-400 uppercase mb-2">
                  {section.heading}
                </p>
              )}
              {section.children.map((item) => {
                const fullUrl = `${basePath}${item.url}`;
                const isActive = pathname === fullUrl || pathname.startsWith(`${fullUrl}/`);

                return (
                  <Link
                    key={item.id}
                    to={fullUrl}
                    onClick={onClose}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm transition-colors ${
                      isActive
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-slate-600 dark:text-slate-400 hover:bg-primary/5 hover:text-primary"
                    }`}
                  >
                    <Icon
                      icon={item.icon || "ri:checkbox-blank-circle-line"}
                      width="20"
                      height="20"
                    />
                    {item.name}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SidebarLayout;