<p align="center">
  <img src="./assets/logo.svg" alt="Hotel Management Control Panel Logo" width="110" />
</p>

<h1 align="center">Hotel Management Control Panel</h1>

<p align="center">
  An internal MERN Stack (MongoDB, Express.js, React, Node.js + TypeScript) administration & front-desk control panel for managing hotel rooms, guests, check-ins, water bottle services, manual payments, billing, and reports.
</p>

---

## Overview

This system is a streamlined **internal Hotel Management Control Panel** built for hotel administrators and receptionists. It replaces public-facing booking portals with a focused operations dashboard featuring role-based access control, dark/light themes, INR (`₹`) billing, and end-to-end stay lifecycle management.

### Key Capabilities

- **Dashboard**: Real-time metrics from MongoDB — Total Rooms, Available Rooms, Occupied Rooms, Today's Check-ins, Today's Check-outs, Total Payments Received, Pending Payments, and Water Bottle Sales.
- **Room Inventory Management**: Add, edit, and manage rooms (`roomId`, `roomNumber`, `roomType`, Per Day rate, Monthly Package rate, floor, and `Available` / `Occupied` / `Maintenance` status), view currently assigned guests, and inspect full room occupancy history.
- **Guest Management**: Manually register guests with auto-generated or one-click **Generate** Guest ID (`GST-XXXXX`), full name, phone number, address, number of guests, stay package (`Daily` / `Monthly`), duration, remarks, and complete stay history.
- **Order & Stay Management (Check-in → Water Bottle Service → Check-out)**:
  - **Check-in**: Select an available room, pick an existing guest or register a new one inline, choose **Daily (Per Day/Night)** or **Monthly Package** pricing (auto-calculating `Rate × Days/Months`), record check-in & expected check-out date/time, and optionally collect an advance payment. Automatically marks the room as `Occupied` and prevents duplicate active stays.
  - **Water Bottle Services**: Record water bottle deliveries (`Quantity × Unit Price`) for active stays/occupied rooms with timestamps; charges are automatically synced to the stay's final bill.
  - **Manual Payments**: Record external payments (**Cash**, **UPI**, **Bank Transfer**) with advance, partial, and multiple payment entries, duplicate-submission protection, and automatic outstanding balance calculation (`Total Bill - Payments Received`).
  - **Check-out & Final Billing**: Record actual check-out date/time, review room + water bottle charges, collect any remaining balance, generate the final invoice, and release the room back to `Available` while preserving full historical records.
- **Invoices & Reports**: View, print, and download itemized invoices; inspect monthly collection trends, payment method breakdowns, and top-performing rooms.
- **Settings**: Manage your staff profile, room category presets, and Admin/Receptionist accounts.

---

## Folder Structure

```text
Hotel-Management-System/
├── assets/
│   └── logo.svg                        # Project logo
├── Backend/
│   ├── .env.example                    # Backend environment template
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                    # Express app setup (CORS, Helmet, Rate Limit, Morgan)
│       ├── server.ts                   # HTTP server entry point
│       ├── seedLoginAccounts.ts        # Seeds Admin & Receptionist accounts
│       ├── seedDatabase.ts             # Optional initial admin seeder
│       ├── DB/
│       │   ├── connection.ts           # MongoDB connection
│       │   └── Models/                 # Mongoose schemas (Room, RoomCategory, Guest, Booking,
│       │                               # WaterBottleSupply, Payment, Invoice, Employee, Notification)
│       ├── Modules/
│       │   ├── index.routes.ts         # Root API router (/dashboard)
│       │   └── dashboard/              # Protected internal control panel modules
│       │       ├── auth/               # Staff login & password reset
│       │       ├── room/               # Room CRUD & occupancy history
│       │       ├── roomCategory/       # Room category presets
│       │       ├── guest/              # Guest registration & stay history
│       │       ├── booking/            # Check-in, active stays, check-out
│       │       ├── waterBottle/        # Water bottle supply tracking
│       │       ├── payment/            # Manual payment ledger
│       │       ├── invoice/            # Itemized billing & invoices
│       │       ├── employee/           # Staff account management
│       │       ├── notification/       # Internal notifications
│       │       ├── dashboard.controller.ts
│       │       └── dashboard.routes.ts
│       └── utils/
│           ├── auth.middleware.ts      # JWT protect & role-based allowTo middleware
│           ├── billing.ts              # Centralized stay & invoice total/balance sync
│           └── password.ts             # Bcrypt + pepper password hashing
├── Frontend/
│   ├── .env.example                    # Frontend environment template
│   ├── package.json
│   ├── vite.config.js                  # Vite dev server (port 6501)
│   └── src/
│       ├── App.jsx                     # Protected control panel routes
│       ├── main.jsx
│       ├── components/                 # Sidebar, Topbar, StatCard, FeedbackCard, ProtectedRoute
│       ├── context/ThemeContext.jsx    # Dark (pure black/gray) & Light theme state
│       ├── data/sidebarItems.js        # Sidebar navigation configuration
│       ├── layouts/AdminLayout.jsx
│       ├── pages/                      # Dashboard, Rooms, Guests, CheckIn, CheckOut,
│       │                               # WaterBottleServices, Payments, Invoices, Reports, Settings, Login
│       ├── services/
│       │   ├── api.js                  # Axios client & dashboard API methods
│       │   └── auth.js                 # LocalStorage JWT session helpers
│       ├── styles/sidebar.css          # Theme & layout styling
│       └── utils/                      # currency.js (INR ₹) & date.js
└── README.md
```

---

## Prerequisites

- **Node.js** v18+ and **npm**
- **MongoDB** (Local MongoDB instance or MongoDB Atlas connection string)

---

## Setup & Running Locally

### 1. Configure Environment Variables

**Backend** (`Backend/.env` from `Backend/.env.example`):
```env
NODE_ENV=development
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/hotel_management_system
JWT_SECRET=your_strong_jwt_secret
JWT_EXPIRES_IN=7d
PEPPER=your_optional_pepper
SALT_ROUNDS=10
CLIENT_URL=http://localhost:6501
FIRST_ADMIN_FULL_NAME=Hotel Admin
FIRST_ADMIN_EMAIL=admin@hotel.com
FIRST_ADMIN_PASSWORD=change_me_123
```

**Frontend** (`Frontend/.env` from `Frontend/.env.example`):
```env
VITE_API_URL=http://localhost:3000
```

### 2. Install Dependencies

```powershell
# Backend
cd Backend
npm install

# Frontend
cd ../Frontend
npm install
```

### 3. Seed Initial Staff Accounts

```powershell
cd Backend
npm run seed:login-accounts
```
This creates:
- **Admin**: `admin@hotel.com` / `<FIRST_ADMIN_PASSWORD>`
- **Receptionist**: `reception@hotel.com` / `<FIRST_ADMIN_PASSWORD>`

### 4. Start the Application

```powershell
# Terminal 1 — Start Backend API (port 3000)
cd Backend
npm run dev

# Terminal 2 — Start Frontend Control Panel (port 6501)
cd Frontend
npm run dev
```

Open `http://localhost:6501` in your browser and log in with the seeded staff credentials.

---

## Tech Stack

- **Backend**: Node.js, Express.js, TypeScript, MongoDB, Mongoose, JWT, Bcrypt, Helmet, CORS
- **Frontend**: React 18, Vite, React Router DOM, React Bootstrap 5, Axios, Chart.js, FontAwesome
