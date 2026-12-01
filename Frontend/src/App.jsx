import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from './layouts/AdminLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import RoomsPage from './pages/RoomsPage.jsx';
import GuestsPage from './pages/GuestsPage.jsx';
import CheckInPage from './pages/CheckInPage.jsx';
import CheckOutPage from './pages/CheckOutPage.jsx';
import WaterBottleServicesPage from './pages/WaterBottleServicesPage.jsx';
import PaymentsPage from './pages/PaymentsPage.jsx';
import InvoicesPage from './pages/InvoicesPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

const DASHBOARD_ROLES = ['Admin', 'Manager', 'Receptionist', 'Service'];
const OPERATIONS_ROLES = ['Admin', 'Manager', 'Receptionist'];

const dashboardOnly = (element, allowedRoles = DASHBOARD_ROLES) => (
  <ProtectedRoute
    redirectTo="/dashboard/login"
    unauthorizedRedirectTo="/dashboard"
    allowedAccountTypes={['dashboard']}
    allowedRoles={allowedRoles}
  >
    {element}
  </ProtectedRoute>
);

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard/login" element={<LoginPage />} />
      <Route path="/dashboard/forgot-password" element={<ResetPasswordPage accountType="employee" />} />

      <Route
        element={
          <ProtectedRoute
            redirectTo="/dashboard/login"
            unauthorizedRedirectTo="/dashboard/login"
            allowedAccountTypes={['dashboard']}
          />
        }
      >
        <Route path="/dashboard" element={<AdminLayout />}>
          <Route index element={dashboardOnly(<DashboardPage />)} />
          <Route path="rooms" element={dashboardOnly(<RoomsPage />, OPERATIONS_ROLES)} />
          <Route path="guests" element={dashboardOnly(<GuestsPage />, OPERATIONS_ROLES)} />
          <Route path="check-in" element={dashboardOnly(<CheckInPage />, OPERATIONS_ROLES)} />
          <Route path="check-out" element={dashboardOnly(<CheckOutPage />, OPERATIONS_ROLES)} />
          <Route path="water-bottles" element={dashboardOnly(<WaterBottleServicesPage />)} />
          <Route path="payments" element={dashboardOnly(<PaymentsPage />, OPERATIONS_ROLES)} />
          <Route path="invoices" element={dashboardOnly(<InvoicesPage />, OPERATIONS_ROLES)} />
          <Route path="reports" element={dashboardOnly(<ReportsPage />, OPERATIONS_ROLES)} />
          <Route path="settings" element={dashboardOnly(<SettingsPage />)} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default App;
