import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate
} from "react-router-dom";
import { useContext } from "react";
import {
  AuthContext,
  ROLE_BASE_PATHS,
  getWrmsDashboardPath,
  normalizeWrmsRole
} from "./AuthContext";
import { ALL_WRMS_ROLES, WRMS_ROLES } from "../utils/permissions";
import LoginPage from "../pages/auth/LoginPage";

// --- DASHBOARD ---
import SuperAdminDashboard from "../pages/superadmin/dashboard/Dashboard";

// --- MASTER DATA & INFRASTRUKTUR GUDANG ---
import RegionIndexPage from "../pages/wrms/regions/indexPage";
import BulogBranchIndexPage from "../pages/wrms/bulog-branches/indexPage";
import WarehouseUnitTypeIndexPage from "../pages/wrms/warehouse-unit-types/indexPage";
import CommodityIndexPage from "../pages/wrms/commodities/indexPage";
import PackagingTypeIndexPage from "../pages/wrms/packaging-types/indexPage";
import CounterpartyIndexPage from "../pages/wrms/counterparties/indexPage";
import WarehouseComplexIndexPage from "../pages/wrms/warehouse-complexes/indexPage";
import WarehouseUnitIndexPage from "../pages/wrms/warehouse-units/indexPage";
import WarehouseZoneIndexPage from "../pages/wrms/warehouse-zones/indexPage";
import StapelIndexPage from "../pages/wrms/stapels/indexPage";
import CctvCameraIndexPage from "../pages/wrms/cctv-cameras/indexPage";
import UserIndexPage from "../pages/wrms/users/indexPage";
import ActivityLogIndexPage from "../pages/wrms/activity-logs/indexPage";

// --- STOCK BATCHES, INBOUND & OUTBOUND ---
import StockBatchIndexPage from "../pages/wrms/stock-batches/indexPage";
import StockBatchDetailPage from "../pages/wrms/stock-batches/detailPage";

import InboundOrderIndexPage from "../pages/wrms/inbound-orders/indexPage";
import InboundOrderAddPage from "../pages/wrms/inbound-orders/addPage";
import InboundOrderDetailPage from "../pages/wrms/inbound-orders/detailPage";

import OutboundOrderIndexPage from "../pages/wrms/outbound-orders/indexPage";
import OutboundOrderAddPage from "../pages/wrms/outbound-orders/addPage";
import OutboundOrderDetailPage from "../pages/wrms/outbound-orders/detailPage";

// --- STOCK MUTATIONS, STOCK OPNAMES & BAST DOCUMENTS ---
import StockMutationIndexPage from "../pages/wrms/stock-mutations/indexPage";
import StockMutationAddPage from "../pages/wrms/stock-mutations/addPage";
import StockMutationDetailPage from "../pages/wrms/stock-mutations/detailPage";

import StockOpnameIndexPage from "../pages/wrms/stock-opnames/indexPage";
import StockOpnameAddPage from "../pages/wrms/stock-opnames/addPage";
import StockOpnameDetailPage from "../pages/wrms/stock-opnames/detailPage";

import BastDocumentIndexPage from "../pages/wrms/bast-documents/indexPage";
import BastDocumentAddPage from "../pages/wrms/bast-documents/addPage";
import BastDocumentDetailPage from "../pages/wrms/bast-documents/detailPage";

const OPS_TX_ROLES = [
  WRMS_ROLES.SUPERADMIN,
  WRMS_ROLES.COMPLEX_HEAD,
  WRMS_ROLES.UNIT_HEAD,
  WRMS_ROLES.QC_OFFICER,
  WRMS_ROLES.WEIGH_CLERK
];

const CREATE_EDIT_TX_ROLES = [
  WRMS_ROLES.SUPERADMIN,
  WRMS_ROLES.UNIT_HEAD,
  WRMS_ROLES.WEIGH_CLERK
];

const HEAD_ROLES = [
  WRMS_ROLES.SUPERADMIN,
  WRMS_ROLES.COMPLEX_HEAD,
  WRMS_ROLES.UNIT_HEAD
];

const UnauthorizedPage = () => (
  <div className="h-screen flex flex-col gap-2 justify-center items-center">
    <h2 className="text-xl font-bold text-red-600">403 - Akses Ditolak</h2>
    <p className="text-xs text-slate-500">
      Role akun Anda tidak memiliki izin untuk membuka halaman ini.
    </p>
  </div>
);

const PublicRoute = ({ children }) => {
  const { user } = useContext(AuthContext);
  const token = localStorage.getItem("jwt_token");

  if (user && token) {
    return <Navigate to={getWrmsDashboardPath(user.role)} replace />;
  }
  return children;
};

const PrivateRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useContext(AuthContext);
  const token = localStorage.getItem("jwt_token");

  if (loading) return <div className="p-6">Loading...</div>;
  if (!token) return <Navigate to="/login" replace />;
  if (!user) return <div className="p-6">Loading...</div>;

  const currentRole = normalizeWrmsRole(user.role);
  const normalizedAllowed = Array.isArray(allowedRoles)
    ? allowedRoles.map((r) => normalizeWrmsRole(r))
    : null;

  if (normalizedAllowed && !normalizedAllowed.includes(currentRole)) {
    return <UnauthorizedPage />;
  }

  return children;
};

const AppRoutes = () => {
  return (
    <Router>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicRoute>
              <LoginPage />
            </PublicRoute>
          }
        />
        <Route path="/" element={<Navigate to="/login" replace />} />

        {Object.entries(ROLE_BASE_PATHS).map(([roleKey, prefix]) => (
          <Route key={roleKey} path={prefix}>
            {/* --- DASHBOARD --- */}
            <Route
              path="dashboard"
              element={
                <PrivateRoute allowedRoles={[roleKey]}>
                  <SuperAdminDashboard />
                </PrivateRoute>
              }
            />

            {/* --- MASTER DATA & INFRASTRUKTUR --- */}
            <Route
              path="regions"
              element={
                <PrivateRoute allowedRoles={[WRMS_ROLES.SUPERADMIN]}>
                  <RegionIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="bulog-branches"
              element={
                <PrivateRoute allowedRoles={HEAD_ROLES}>
                  <BulogBranchIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="warehouse-unit-types"
              element={
                <PrivateRoute allowedRoles={HEAD_ROLES}>
                  <WarehouseUnitTypeIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="commodities"
              element={
                <PrivateRoute allowedRoles={OPS_TX_ROLES}>
                  <CommodityIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="packaging-types"
              element={
                <PrivateRoute allowedRoles={OPS_TX_ROLES}>
                  <PackagingTypeIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="counterparties"
              element={
                <PrivateRoute
                  allowedRoles={[
                    WRMS_ROLES.SUPERADMIN,
                    WRMS_ROLES.COMPLEX_HEAD,
                    WRMS_ROLES.UNIT_HEAD,
                    WRMS_ROLES.WEIGH_CLERK,
                    WRMS_ROLES.SECURITY
                  ]}
                >
                  <CounterpartyIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="warehouse-complexes"
              element={
                <PrivateRoute allowedRoles={HEAD_ROLES}>
                  <WarehouseComplexIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="warehouse-units"
              element={
                <PrivateRoute allowedRoles={OPS_TX_ROLES}>
                  <WarehouseUnitIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="warehouse-zones"
              element={
                <PrivateRoute allowedRoles={OPS_TX_ROLES}>
                  <WarehouseZoneIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="stapels"
              element={
                <PrivateRoute allowedRoles={OPS_TX_ROLES}>
                  <StapelIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="cctv-cameras"
              element={
                <PrivateRoute
                  allowedRoles={[
                    WRMS_ROLES.SUPERADMIN,
                    WRMS_ROLES.COMPLEX_HEAD,
                    WRMS_ROLES.UNIT_HEAD,
                    WRMS_ROLES.SECURITY
                  ]}
                >
                  <CctvCameraIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="users"
              element={
                <PrivateRoute allowedRoles={[WRMS_ROLES.SUPERADMIN]}>
                  <UserIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="activity-logs"
              element={
                <PrivateRoute allowedRoles={HEAD_ROLES}>
                  <ActivityLogIndexPage />
                </PrivateRoute>
              }
            />

            {/* --- STOCK BATCHES --- */}
            <Route
              path="stock-batches"
              element={
                <PrivateRoute allowedRoles={OPS_TX_ROLES}>
                  <StockBatchIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="stock-batches/detail/:id"
              element={
                <PrivateRoute allowedRoles={OPS_TX_ROLES}>
                  <StockBatchDetailPage />
                </PrivateRoute>
              }
            />

            {/* --- INBOUND ORDERS --- */}
            <Route
              path="inbound-orders"
              element={
                <PrivateRoute allowedRoles={ALL_WRMS_ROLES}>
                  <InboundOrderIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="inbound-orders/add"
              element={
                <PrivateRoute allowedRoles={CREATE_EDIT_TX_ROLES}>
                  <InboundOrderAddPage />
                </PrivateRoute>
              }
            />
            <Route
              path="inbound-orders/edit/:id"
              element={
                <PrivateRoute allowedRoles={CREATE_EDIT_TX_ROLES}>
                  <InboundOrderAddPage />
                </PrivateRoute>
              }
            />
            <Route
              path="inbound-orders/detail/:id"
              element={
                <PrivateRoute allowedRoles={ALL_WRMS_ROLES}>
                  <InboundOrderDetailPage />
                </PrivateRoute>
              }
            />

            {/* --- OUTBOUND ORDERS --- */}
            <Route
              path="outbound-orders"
              element={
                <PrivateRoute allowedRoles={ALL_WRMS_ROLES}>
                  <OutboundOrderIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="outbound-orders/add"
              element={
                <PrivateRoute allowedRoles={CREATE_EDIT_TX_ROLES}>
                  <OutboundOrderAddPage />
                </PrivateRoute>
              }
            />
            <Route
              path="outbound-orders/edit/:id"
              element={
                <PrivateRoute allowedRoles={CREATE_EDIT_TX_ROLES}>
                  <OutboundOrderAddPage />
                </PrivateRoute>
              }
            />
            <Route
              path="outbound-orders/detail/:id"
              element={
                <PrivateRoute allowedRoles={ALL_WRMS_ROLES}>
                  <OutboundOrderDetailPage />
                </PrivateRoute>
              }
            />

            {/* --- STOCK MUTATIONS --- */}
            <Route
              path="stock-mutations"
              element={
                <PrivateRoute allowedRoles={OPS_TX_ROLES}>
                  <StockMutationIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="stock-mutations/add"
              element={
                <PrivateRoute
                  allowedRoles={[
                    WRMS_ROLES.SUPERADMIN,
                    WRMS_ROLES.COMPLEX_HEAD,
                    WRMS_ROLES.UNIT_HEAD,
                    WRMS_ROLES.WEIGH_CLERK
                  ]}
                >
                  <StockMutationAddPage />
                </PrivateRoute>
              }
            />
            <Route
              path="stock-mutations/edit/:id"
              element={
                <PrivateRoute
                  allowedRoles={[
                    WRMS_ROLES.SUPERADMIN,
                    WRMS_ROLES.COMPLEX_HEAD,
                    WRMS_ROLES.UNIT_HEAD,
                    WRMS_ROLES.WEIGH_CLERK
                  ]}
                >
                  <StockMutationAddPage />
                </PrivateRoute>
              }
            />
            <Route
              path="stock-mutations/detail/:id"
              element={
                <PrivateRoute allowedRoles={OPS_TX_ROLES}>
                  <StockMutationDetailPage />
                </PrivateRoute>
              }
            />

            {/* --- STOCK OPNAMES --- */}
            <Route
              path="stock-opnames"
              element={
                <PrivateRoute allowedRoles={OPS_TX_ROLES}>
                  <StockOpnameIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="stock-opnames/add"
              element={
                <PrivateRoute
                  allowedRoles={[
                    WRMS_ROLES.SUPERADMIN,
                    WRMS_ROLES.UNIT_HEAD,
                    WRMS_ROLES.QC_OFFICER,
                    WRMS_ROLES.WEIGH_CLERK
                  ]}
                >
                  <StockOpnameAddPage />
                </PrivateRoute>
              }
            />
            <Route
              path="stock-opnames/edit/:id"
              element={
                <PrivateRoute allowedRoles={OPS_TX_ROLES}>
                  <StockOpnameAddPage />
                </PrivateRoute>
              }
            />
            <Route
              path="stock-opnames/detail/:id"
              element={
                <PrivateRoute allowedRoles={OPS_TX_ROLES}>
                  <StockOpnameDetailPage />
                </PrivateRoute>
              }
            />

            {/* --- BAST DOCUMENTS --- */}
            <Route
              path="bast-documents"
              element={
                <PrivateRoute allowedRoles={ALL_WRMS_ROLES}>
                  <BastDocumentIndexPage />
                </PrivateRoute>
              }
            />
            <Route
              path="bast-documents/add"
              element={
                <PrivateRoute allowedRoles={CREATE_EDIT_TX_ROLES}>
                  <BastDocumentAddPage />
                </PrivateRoute>
              }
            />
            <Route
              path="bast-documents/edit/:id"
              element={
                <PrivateRoute allowedRoles={CREATE_EDIT_TX_ROLES}>
                  <BastDocumentAddPage />
                </PrivateRoute>
              }
            />
            <Route
              path="bast-documents/detail/:id"
              element={
                <PrivateRoute allowedRoles={ALL_WRMS_ROLES}>
                  <BastDocumentDetailPage />
                </PrivateRoute>
              }
            />
          </Route>
        ))}

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
};

export default AppRoutes;