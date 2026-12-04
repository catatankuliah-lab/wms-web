import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate
} from "react-router-dom";
import { useContext } from "react";
import {
  AuthContext,
  getWrmsDashboardPath
} from "./AuthContext";
import LoginPage from "../pages/auth/LoginPage";

// --- SUPER ADMIN DASHBOARD ---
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

const ALL_ROLES = [
  "SUPERADMIN",
  "COMPLEX_HEAD",
  "UNIT_HEAD",
  "QC_OFFICER",
  "WEIGH_CLERK",
  "SECURITY"
];

const OPS_TX_ROLES = [
  "SUPERADMIN",
  "COMPLEX_HEAD",
  "UNIT_HEAD",
  "QC_OFFICER",
  "WEIGH_CLERK"
];

const HEAD_ROLES = ["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"];

const UnauthorizedPage = () => (
  <div className="h-screen flex justify-center items-center">
    <h2 className="text-xl font-bold text-red-600">403 - Akses Ditolak</h2>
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

  const currentRole = String(user.role || "").trim().toUpperCase();
  const normalizedAllowed = Array.isArray(allowedRoles)
    ? allowedRoles.map((r) => String(r).trim().toUpperCase())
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

        {/* --- DASHBOARD SUPER ADMIN --- */}
        <Route
          path="/super-admin/dashboard"
          element={
            <PrivateRoute allowedRoles={["SUPERADMIN"]}>
              <SuperAdminDashboard />
            </PrivateRoute>
          }
        />

        {/* --- MASTER DATA & INFRASTRUKTUR --- */}
        <Route
          path="/super-admin/regions"
          element={
            <PrivateRoute allowedRoles={HEAD_ROLES}>
              <RegionIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/bulog-branches"
          element={
            <PrivateRoute allowedRoles={HEAD_ROLES}>
              <BulogBranchIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/warehouse-unit-types"
          element={
            <PrivateRoute allowedRoles={HEAD_ROLES}>
              <WarehouseUnitTypeIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/commodities"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <CommodityIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/packaging-types"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <PackagingTypeIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/counterparties"
          element={
            <PrivateRoute allowedRoles={OPS_TX_ROLES}>
              <CounterpartyIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/warehouse-complexes"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <WarehouseComplexIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/warehouse-units"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <WarehouseUnitIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/warehouse-zones"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <WarehouseZoneIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/stapels"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <StapelIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/cctv-cameras"
          element={
            <PrivateRoute allowedRoles={["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD", "SECURITY"]}>
              <CctvCameraIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/users"
          element={
            <PrivateRoute allowedRoles={["SUPERADMIN", "COMPLEX_HEAD"]}>
              <UserIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/activity-logs"
          element={
            <PrivateRoute allowedRoles={["SUPERADMIN", "COMPLEX_HEAD", "UNIT_HEAD"]}>
              <ActivityLogIndexPage />
            </PrivateRoute>
          }
        />

        {/* --- STOCK BATCHES --- */}
        <Route
          path="/super-admin/stock-batches"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <StockBatchIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/stock-batches/detail/:id"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <StockBatchDetailPage />
            </PrivateRoute>
          }
        />

        {/* --- INBOUND ORDERS --- */}
        <Route
          path="/super-admin/inbound-orders"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <InboundOrderIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/inbound-orders/add"
          element={
            <PrivateRoute allowedRoles={OPS_TX_ROLES}>
              <InboundOrderAddPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/inbound-orders/edit/:id"
          element={
            <PrivateRoute allowedRoles={OPS_TX_ROLES}>
              <InboundOrderAddPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/inbound-orders/detail/:id"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <InboundOrderDetailPage />
            </PrivateRoute>
          }
        />

        {/* --- OUTBOUND ORDERS --- */}
        <Route
          path="/super-admin/outbound-orders"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <OutboundOrderIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/outbound-orders/add"
          element={
            <PrivateRoute allowedRoles={OPS_TX_ROLES}>
              <OutboundOrderAddPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/outbound-orders/edit/:id"
          element={
            <PrivateRoute allowedRoles={OPS_TX_ROLES}>
              <OutboundOrderAddPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/outbound-orders/detail/:id"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <OutboundOrderDetailPage />
            </PrivateRoute>
          }
        />

        {/* --- STOCK MUTATIONS --- */}
        <Route
          path="/super-admin/stock-mutations"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <StockMutationIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/stock-mutations/add"
          element={
            <PrivateRoute allowedRoles={OPS_TX_ROLES}>
              <StockMutationAddPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/stock-mutations/edit/:id"
          element={
            <PrivateRoute allowedRoles={OPS_TX_ROLES}>
              <StockMutationAddPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/stock-mutations/detail/:id"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <StockMutationDetailPage />
            </PrivateRoute>
          }
        />

        {/* --- STOCK OPNAMES --- */}
        <Route
          path="/super-admin/stock-opnames"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <StockOpnameIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/stock-opnames/add"
          element={
            <PrivateRoute allowedRoles={OPS_TX_ROLES}>
              <StockOpnameAddPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/stock-opnames/edit/:id"
          element={
            <PrivateRoute allowedRoles={OPS_TX_ROLES}>
              <StockOpnameAddPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/stock-opnames/detail/:id"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <StockOpnameDetailPage />
            </PrivateRoute>
          }
        />

        {/* --- BAST DOCUMENTS --- */}
        <Route
          path="/super-admin/bast-documents"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <BastDocumentIndexPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/bast-documents/add"
          element={
            <PrivateRoute allowedRoles={OPS_TX_ROLES}>
              <BastDocumentAddPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/bast-documents/edit/:id"
          element={
            <PrivateRoute allowedRoles={OPS_TX_ROLES}>
              <BastDocumentAddPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/super-admin/bast-documents/detail/:id"
          element={
            <PrivateRoute allowedRoles={ALL_ROLES}>
              <BastDocumentDetailPage />
            </PrivateRoute>
          }
        />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
};

export default AppRoutes;