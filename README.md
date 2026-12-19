# WarrantyWise

**Smart Product Warranty & Maintenance Management System**

WarrantyWise is a MERN-based web application that helps individuals manage purchased products, track manufacturer and extended warranty coverage, organize invoices and certificates, schedule maintenance, and monitor ownership expenses in one place.

Developed for the Software Developer Intern technical assessment at **Frigga Cloud Labs**.

**Developer:** Lahari Vadlagattu  
[GitHub Profile](https://github.com/lahari-164) · [LinkedIn](https://www.linkedin.com/in/lahari164) · [Project Repository](https://github.com/lahari-164/WarrantyWise)

## Problem Statement

People often misplace purchase invoices and warranty certificates, forget warranty expiry dates, overlook gaps between original and extended coverage, and lose track of servicing schedules and repair expenses.

## Proposed Solution

WarrantyWise centralizes product details, supporting documents, warranty coverage, service records, and expenses. It calculates warranty status dynamically, highlights coverage gaps, and displays in-app reminders for expiring warranties and upcoming or overdue maintenance.

## Main Features

- **Authentication:** Register, sign in, sign out, update profile details, and change passwords using JWT-based authentication and bcrypt password hashing.
- **Dashboard:** View product and warranty statistics, recent products, storage usage, actionable reminders, expenses, and charts.
- **Product Management:** Create, view, edit, delete, search, filter, and sort product records.
- **Warranty Tracker:** Track original and extended warranties, effective coverage, expiry dates, remaining days, and coverage gaps.
- **Extended Warranty:** Record an optional additional warranty with provider, plan, coverage dates, cost, policy number, notes, and certificate.
- **Document Management:** Upload, preview, download, replace, and delete invoices and both warranty certificate types using MongoDB GridFS.
- **Maintenance:** Manage upcoming and completed services, overdue records, costs, and follow-up dates.
- **Expenses & Reports:** Analyze purchase, extended-warranty, and completed maintenance expenses using charts and product-wise summaries.
- **Reminders:** Display warranty expirations, upcoming coverage, coverage gaps, and maintenance reminders.

## Application Screenshots

The following screenshots show the application populated with sample product, warranty, document, and maintenance records.

### Dashboard
![Dashboard](docs/Screenshots/Dashboard.png)

### Authentication

| Login | Registration |
| --- | --- |
| ![Login](docs/Screenshots/Login.png) | ![Registration](docs/Screenshots/Register.png) |

### Product Management

![My Products](docs/Screenshots/My%20Products.png)
![Product Details or Form](docs/Screenshots/Products.png)

### Warranty Tracker

![Warranty Tracker](docs/Screenshots/Warranty%20Tracker.png)

### Documents

![Document Management](docs/Screenshots/Documents.png)

### Maintenance

![Maintenance](docs/Screenshots/Maintenance.png)

### Expenses & Reports

![Expenses](docs/Screenshots/Expenses.png)

### Reminders

![Reminders](docs/Screenshots/Reminder.png)

## Technology Stack and Tools

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, JavaScript, Tailwind CSS v4, React Router, Axios, Lucide React, Recharts, React Hot Toast |
| Backend | Node.js, Express.js, Mongoose, dotenv, CORS, Helmet, express-rate-limit |
| Authentication | JSON Web Tokens (JWT), bcryptjs |
| Database and files | MongoDB Atlas, MongoDB GridFS, Multer |
| Development and testing | VS Code, MongoDB Compass, Postman, Nodemon, Oxlint, npm |
| Version control | Git, GitHub |
| AI-assisted development | Code0 VS Code extension, Claude, ChatGPT, Antigravity |

## Application Architecture

```mermaid
flowchart TD
    U[User browser] --> R[React and Vite frontend]
    R <-->|Axios REST requests and JSON responses| E[Express REST API]
    E --> A[JWT authentication and ownership checks]
    A --> C[Controllers and validation]
    C --> M[Mongoose models]
    C --> G[Multer and GridFS service]
    M --> D[(MongoDB Atlas)]
    G --> D
```

The frontend manages forms, navigation, and authenticated API calls. Express routes requests to controllers, which validate input and apply business logic and ownership checks. Mongoose communicates with MongoDB Atlas; GridFS stores uploaded document content separately from product metadata.

## Project Structure

```text
WarrantyWise/
├── backend/
│   ├── config/          # Environment, MongoDB and GridFS configuration
│   ├── controllers/     # Authentication, products, documents, maintenance, dashboard
│   ├── middleware/      # Authentication, upload, rate limiting and error handling
│   ├── models/          # User, Product and Maintenance schemas
│   ├── routes/          # Express REST API routes
│   ├── services/        # Document storage services
│   ├── utils/           # Validation, JWT and warranty calculations
│   ├── .env.example
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/  # Reusable UI and feature components
│   │   ├── context/     # Authentication state
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/       # Application pages
│   │   ├── services/    # Axios API integration
│   │   ├── utils/
│   │   ├── App.jsx      # Routing and lazy-loaded pages
│   │   └── index.css
│   └── .env.example
├── docs/
│   └── Screenshots/
├── .gitignore
└── README.md
```

## Database Design

| Collection | Purpose and key fields |
| --- | --- |
| `users` | Name, unique email, bcrypt password hash, timestamps |
| `products` | Owner (`userId`), product information, purchase date and price, warranty duration and expiry, document metadata, optional embedded `extendedWarranty` |
| `maintenances` | Owner (`userId`), associated `productId`, service date, description, cost, next service date, and status |
| `documents.files` | GridFS file metadata |
| `documents.chunks` | GridFS binary file chunks |

```mermaid
erDiagram
    USERS ||--o{ PRODUCTS : owns
    USERS ||--o{ MAINTENANCES : owns
    PRODUCTS ||--o{ MAINTENANCES : has
    PRODUCTS ||--o{ GRIDFS_FILES : references
    GRIDFS_FILES ||--o{ GRIDFS_CHUNKS : contains
```

Extended warranty details are embedded in the product document, with certificate metadata stored in the optional extended warranty subdocument. Existing products without extended warranties remain compatible. Warranty status is calculated when data is read rather than stored as a static value.

## Setup and Installation

### Prerequisites

- A current Node.js 22 LTS release (Node 22 was used during development), with npm.
- Git.
- MongoDB Atlas cluster or a running local MongoDB instance.

### 1. Clone the repository

```powershell
git clone https://github.com/lahari-164/WarrantyWise.git
cd WarrantyWise
```

### 2. Configure MongoDB Atlas

Create a database user, allow your development machine's IP address under Network Access, and obtain the connection URI for the `warrantywise` database. Keep credentials private.

### 3. Start the backend (terminal 1)

```powershell
cd backend
npm ci
Copy-Item .env.example .env
```

Edit `backend/.env` using your own connection URI and random JWT secret.

| Variable | Example or purpose |
| --- | --- |
| `NODE_ENV` | `development` |
| `PORT` | `5000` |
| `MONGO_URI` | Your MongoDB connection URI (private) |
| `JWT_SECRET` | Private random secret, at least 32 characters |
| `JWT_EXPIRES_IN` | `7d` |
| `FRONTEND_URLS` | `http://localhost:5173` |
| `MAX_DOCUMENT_SIZE_MB` | `2` |
| `USER_STORAGE_QUOTA_MB` | `20` |

```powershell
npm run dev
```

Check the API health at <http://localhost:5000/>.

### 4. Start the frontend (terminal 2)

From the repository root:

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
```

Set `VITE_API_BASE_URL=http://localhost:5000/api` in `frontend/.env`.

```powershell
npm run dev
```

Open <http://localhost:5173/> in your browser and register or sign in.

> Keep both terminals running. MongoDB Atlas is a hosted database, so no separate local database command is required when using Atlas. Never commit real `.env` files or credentials.

## API Overview

Base URL: `http://localhost:5000/api`. Registration, login, and the root health check are public; other API operations require `Authorization: Bearer <JWT>`.

| Module | Method and endpoint | Purpose |
| --- | --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login` | Register and authenticate |
| Profile | `GET /auth/profile`, `PUT /auth/profile`, `PUT /auth/change-password` | Manage account |
| Products | `GET /products`, `POST /products` | List/filter and create |
| Product | `GET /products/:id`, `PUT /products/:id`, `DELETE /products/:id` | View, update and delete |
| Extended warranty | `PUT /products/:id/extended-warranty`, `DELETE /products/:id/extended-warranty` | Save or remove additional coverage |
| Documents | `POST /products/:id/documents/:type` | Upload or replace a file |
| Documents | `GET /products/:id/documents/:type` | Inline preview |
| Documents | `GET /products/:id/documents/:type/download` | Download |
| Documents | `DELETE /products/:id/documents/:type` | Delete |
| Maintenance | `GET /maintenance`, `POST /maintenance` | List/filter and create |
| Maintenance | `GET /maintenance/:id`, `PUT /maintenance/:id`, `DELETE /maintenance/:id` | View, edit and delete |
| Dashboard | `GET /dashboard` | Aggregate warranties, expenses, storage and reminders |

Document types: `invoice`, `warranty`, and `extended-warranty`. Uploads use multipart form data with field name `file`. Expenses and reminders are derived from existing product, maintenance and dashboard APIs rather than separate resources.

## Warranty Calculation and Document Storage

### Warranty calculation

Warranty dates are calculated using UTC calendar days. A zero-month original warranty represents no original coverage, and coverage expiring within 30 days is marked as expiring soon.

- Original and extended coverage dates are evaluated independently.
- Adjacent or overlapping coverage periods are merged into a continuous interval.
- Separated periods produce a coverage gap; a future extended plan does not falsely mark the product as currently covered.
- Month-end and leap-year dates are handled by clamping expiry dates to valid calendar days.
- Product-level dashboard totals count each product once.

### Document handling

Multer validates uploaded PDF, JPG/JPEG and PNG files, including file size, extension and signature. GridFS stores the actual file content; the product stores its reference and metadata. The default limits are 2 MB per file and 20 MB total per user. Product ownership is checked before document operations.

Replacement and deletion attempt to clean up associated GridFS files. Quota checks and cleanup are best-effort under concurrent requests or interrupted operations, as noted in Known Limitations.

### Expenses

`Overall expenses = product purchase value + extended warranty expenses + completed maintenance expenses`

Scheduled maintenance costs are not counted as completed service expenses.

## Testing and Security

### Development verification

| Check | Evidence or result |
| --- | --- |
| API testing | Postman testing throughout backend development, including authentication, product CRUD, documents, maintenance, dashboard, and ownership checks |
| Manual application testing | Core login, product management, document operations, maintenance, expenses, reminders, profile and password workflows exercised during development |
| Extended warranty demonstration | Original and extended coverage, continuous coverage, coverage gaps, certificates, and expense calculations exercised using sample products |
| Code0 warranty review | 26 ad-hoc assertions passed for date boundaries, month-end/leap-year handling, overlap, continuity, gaps, and expiry preview agreement |
| Frontend lint and production build | Passed during the Code0 frontend review and after the targeted frontend fixes |

Run the configured checks from the project root:

```powershell
npm --prefix frontend run lint
npm --prefix frontend run build
```

The backend test script is a placeholder; the ad-hoc utility assertions are not a committed automated test suite. Targeted browser testing of simulated network errors and retry states after the final Code0 changes remains a recommended follow-up.

### Security and validation

- Password hashing with bcrypt and JWT-protected API routes.
- Ownership-based access checks, allowlisted request fields, and input validation.
- Authentication and upload rate limits, explicit CORS origins, Helmet and a JSON size limit.
- File size, extension and signature checks; authenticated file preview/download.
- Aligned frontend and backend date validation from 1900 onward.
- Environment-based configuration and Git exclusion of real secrets.

## AI Development Experience — Code0

[Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) was used for five specific development activities as a review, testing, and targeted implementation assistant. Claude, ChatGPT and Antigravity also assisted with development. Code0 did not generate the entire project.

| Activity | How Code0 assisted | Independent verification and outcome |
| --- | --- | --- |
| 1. Initial architecture and configuration review | Read the starter Express, MongoDB and React configuration; identified missing API integration, permissive CORS and startup-validation gaps. | Independently set up and ran the frontend/backend, verified MongoDB Atlas connectivity, and proceeded with layered routes, controllers and models. Review informed configuration and security improvements. |
| 2. Authentication and product API review | Traced Axios requests, Express routes, JWT handling, Mongoose models and response shapes. | Registration, login, session refresh, product creation and editing were exercised through Postman/browser during development. Code0 found no endpoint or response mismatch in the reviewed login/product paths. |
| 3. Warranty calculation review and testing | Inspected warranty utilities and frontend preview; ran 26 ad-hoc assertions covering leap years, month-end dates, boundaries, overlapping and continuous coverage, and gaps. | Demonstrated continuous coverage for an LG washing machine and a coverage gap for a Canon camera in the application. Code0's assertions passed; a minimum-year mismatch was identified and later fixed. A committed regression suite remains desirable. |
| 4. MongoDB and GridFS review | Traced schemas, file operations, ownership checks, quota calculation and cleanup; identified concurrent-upload and orphaned-file limitations. | Uploaded, previewed, downloaded, replaced and deleted sample certificates/invoices during development and inspected storage statistics and MongoDB collections. Identified concurrency and reconciliation limitations are documented; stress and fault-injection tests remain outstanding. |
| 5. Frontend review, debugging and fixes | Identified silent maintenance/reminder errors, token loss on transient failures and the date validation mismatch; implemented retry states, 1900 minimum and removal of confirmed unused starter assets. | Code0 ran lint and production build successfully after the fixes. Existing application flows were manually exercised during development; final offline/server-error and retry-state regression checks remain recommended. |

The AI suggestions and results were reviewed against the project's real requirements and tested during development; no live deployment or database changes were performed by the final Code0 review task.

## Known Limitations and Future Enhancements

- One optional extended warranty per product; multiple plans could be supported in a future version.
- In-app reminders only; email/push notifications, password reset, Google OAuth, and refresh-token sessions are future enhancements.
- GridFS quota checks are not atomic across concurrent uploads, and orphaned files may not appear in quota totals. Cleanup is best-effort without a reconciliation worker or multi-collection transaction.
- Maintenance does not currently store a service-provider field.
- A repeatable automated integration suite and targeted failure/recovery testing would improve confidence.
- The project is designed for local demonstration and can be deployed in a later phase.

---

**WarrantyWise — developed by Lahari Vadlagattu.**
