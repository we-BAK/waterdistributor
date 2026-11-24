import React from 'react';
import { Route, BrowserRouter as Router, Routes, Navigate } from 'react-router-dom';
import Layout from '../pages/PageLayout/Layout';
import LoginPage from '../pages/Login/loginpage';

// Stockkeeper components
import StockKeeperDashboard from '../pages/Stockkeeper/stockkeep';
import DistributeStock from '../pages/Stockkeeper/DistributeStock';
import DistributionHistory from '../component/DistributionHistory';
import StockReceivedHistory from '../component/StockReceivedHistory';
import ReceiveStock from '../pages/Stockkeeper/ReceiveStock';
import CurrentStockTable from '../component/CurrentStockTable';

// Owner components
import OwnerDashboard from '../pages/owner/OwnerDashboard';
import UserManagement from '../pages/owner/UserManagement';
import PriceSetting from '../pages/owner/PriceSetting';

// Sales components
import Salesperson from './../pages/disributors/Salesperson';
import InsertSale from './../pages/disributors/InsertSale';
import AssignedStock from './../pages/disributors/AssignedStock';
import SellingHistory from './../pages/disributors/SellingHistory';

/**
 * Returns the default dashboard path for a given user role.
 */
// eslint-disable-next-line react-refresh/only-export-components
export const getRoleDashboard = (role) => {
  if (!role) return '/login';
  const normalized = role.trim().toLowerCase();
  if (normalized === 'owner') return '/Owner';
  if (normalized === 'stockkeeper') return '/StockKeeper';
  if (normalized === 'sales') return '/Sales';
  return '/login';
};

const isRole = (userRole, targetRole) => {
  if (!userRole) return false;
  return userRole.trim().toLowerCase() === targetRole.trim().toLowerCase();
};

const RoutingPages = ({ user, setUser, loading, onLogout }) => {
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-sky-100 text-slate-600">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-sm font-medium text-gray-700">Loading water distribution system...</span>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        {/* Login is always the default landing page */}
        <Route
          path="/"
          element={<LoginPage onLoginSuccess={(userData) => setUser(userData)} />}
        />
        <Route
          path="/login"
          element={<LoginPage onLoginSuccess={(userData) => setUser(userData)} />}
        />

        {/* Owner Module */}
        <Route
          path="/Owner"
          element={
            !user ? (
              <Navigate to="/login" replace />
            ) : !isRole(user.role, 'Owner') ? (
              <Navigate to={getRoleDashboard(user.role)} replace />
            ) : (
              <Layout user={user} onLogout={onLogout} />
            )
          }
        >
          <Route index element={<OwnerDashboard />} />
          <Route path="users" element={<UserManagement />} />
          <Route path="userManagement" element={<UserManagement />} />
          <Route path="pricing" element={<PriceSetting />} />
          <Route path="priceSetting" element={<PriceSetting />} />
        </Route>

        {/* Sales Module */}
        <Route
          path="/Sales"
          element={
            !user ? (
              <Navigate to="/login" replace />
            ) : !isRole(user.role, 'Sales') && !isRole(user.role, 'Owner') ? (
              <Navigate to={getRoleDashboard(user.role)} replace />
            ) : (
              <Layout user={user} onLogout={onLogout} />
            )
          }
        >
          <Route index element={<Salesperson />} />
          <Route path="assignedStock" element={<AssignedStock />} />
          <Route path="insertSale" element={<InsertSale />} />
          <Route path="distributionHistory" element={<DistributionHistory />} />
          <Route path="sellingHistory" element={<SellingHistory />} />
        </Route> 

        {/* StockKeeper Module */}
        <Route
          path="/StockKeeper"
          element={
            !user ? (
              <Navigate to="/login" replace />
            ) : !isRole(user.role, 'Stockkeeper') && !isRole(user.role, 'Owner') ? (
              <Navigate to={getRoleDashboard(user.role)} replace />
            ) : (
              <Layout user={user} onLogout={onLogout} />
            )
          }
        >
          <Route index element={<StockKeeperDashboard />} />
          <Route path="distributionForm" element={<DistributeStock />} />
          <Route path="distributeStock" element={<DistributeStock />} />
          <Route path="distributionHistory" element={<DistributionHistory />} />
          <Route path="currentStock" element={<CurrentStockTable />} />
          <Route path="recordReceived" element={<ReceiveStock />} />
          <Route path="receiveStock" element={<ReceiveStock />} />
          <Route path="stockReceivedHistory" element={<StockReceivedHistory />} />
        </Route>

        {/* Fallback route */}
        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />
      </Routes>
    </Router>
  );
};

export default RoutingPages;
