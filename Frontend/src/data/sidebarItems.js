import {
  faChartPie,
  faBed,
  faUsers,
  faRightToBracket,
  faRightFromBracket,
  faBottleWater,
  faMoneyBillWave,
  faFileInvoiceDollar,
  faChartLine,
  faGear,
} from '@fortawesome/free-solid-svg-icons';

export const sidebarItems = [
  { id: 'dashboard', label: 'Dashboard', icon: faChartPie, path: '/dashboard', implemented: true },
  { id: 'rooms', label: 'Room Inventory', icon: faBed, path: '/dashboard/rooms', implemented: true },
  { id: 'guests', label: 'Guests', icon: faUsers, path: '/dashboard/guests', implemented: true },
  { id: 'check-in', label: 'Check-in', icon: faRightToBracket, path: '/dashboard/check-in', implemented: true },
  { id: 'check-out', label: 'Check-out', icon: faRightFromBracket, path: '/dashboard/check-out', implemented: true },
  { id: 'water-bottles', label: 'Water Bottle Services', icon: faBottleWater, path: '/dashboard/water-bottles', implemented: true },
  { id: 'payments', label: 'Payments', icon: faMoneyBillWave, path: '/dashboard/payments', implemented: true },
  { id: 'invoices', label: 'Invoices', icon: faFileInvoiceDollar, path: '/dashboard/invoices', implemented: true },
  { id: 'reports', label: 'Reports', icon: faChartLine, path: '/dashboard/reports', implemented: true },
  { id: 'settings', label: 'Settings', icon: faGear, path: '/dashboard/settings', implemented: true },
];
