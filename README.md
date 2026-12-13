# VECTIS — Football Boots E-Commerce Platform

**VECTIS** is a full-stack e-commerce web application built for browsing and purchasing football boots. It combines a **Django REST Framework + PostgreSQL** backend with a **React 19 + Vite + Tailwind CSS v4** frontend.

The platform features role-based access control (USER & ADMIN), secure cookie-based JWT authentication with CSRF protection, Google OAuth, Cloudinary media management, product and variant management, concurrency-safe inventory reservation, coupon management, and order processing.

The project focuses on practical e-commerce workflows, secure authentication, transactional inventory management, and a scalable API-driven architecture.

---

## 📑 Table of Contents

- [Feature Status](#-feature-status)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Key Engineering Highlights](#-key-engineering-highlights)
- [Security](#-security)
- [API Overview](#-api-overview)
- [Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Setup](#backend-setup)
  - [Frontend Setup](#frontend-setup)
- [Environment Variables](#-environment-variables)
- [Management Commands](#-management-commands)
- [Project Status](#-project-status)

---

## 🚀 Feature Status

### ✅ Implemented Features

#### Authentication & User Security

- **Email & Password Registration:** Registration with hashed 6-digit email OTP verification (`5-minute` expiry, `60-second` resend cooldown, maximum `5` verification attempts, and maximum `3` resends) via Brevo SMTP.
- **Google OAuth Sign-In:** Google Identity Services verification with automatic email linking and profile completion for collecting missing user details.
- **Session & Token Security:** Access and refresh JWTs stored in **HttpOnly cookies**, Django CSRF protection on unsafe requests, automatic token refresh handling in Axios, and session invalidation using `password_reset_version` after password changes or resets.
- **Account Management:** Forgot/reset password using time-limited signed tokens, change password, change email with OTP verification, avatar upload and cropping via Cloudinary, and multiple saved delivery addresses with a single default address constraint.
- **Rate Limiting:** Scoped DRF throttling for authentication endpoints, including login, registration, OTP verification, OTP resend, forgot password, and reset password, along with general anonymous and authenticated user throttling.

#### Customer Storefront & Ordering

- **Catalog Browsing:** Home page featuring Hero, Brands, Categories, Featured Boots, Fresh on the Pitch, and promotional sections.
- **Product Discovery:** Dedicated Brands, Categories, New Arrivals, and Boots listing pages with search, brand/category/price filtering, sorting, and pagination.
- **Product Details:** Multi-colour and UK-size variant selection, stock availability checks, primary/gallery images, and image zoom preview.
- **Wishlist & Cart:** Persistent user wishlist and variant-based shopping cart with a maximum of 10 units per variant and live validation against product, colour, size, and stock availability.
- **Checkout & Coupons:** Delivery address selection, subtotal and shipping calculation (free shipping at ₹7,000 or above; otherwise ₹60), percentage/fixed coupon validation, minimum order amount, discount caps, total usage limits, and per-user usage limits.
- **Orders (COD):** Order placement with immutable product and address snapshots, order history, detailed order tracking, full-order cancellation, and individual order-item cancellation with automatic coupon and order-total recalculation.

#### Admin Panel

- **Customer Management:** List, search, and activate/deactivate customer accounts.
- **Catalog Management:** Manage Brands (with logos), Categories (with images and auto-generated codes), and UK Sizes.
- **Product Management:** Multi-step product setup with product details, category assignment, colour management, drag-and-drop sortable colour image galleries, image cropping, bulk/individual UK size variants, pricing overrides, and stock management.
- **Product Lifecycle:** Product publishing readiness validation, soft deletion, and restoration.
- **Coupon Management:** Create, edit, activate/deactivate, and soft-delete coupons.
- **Order Status API:** Admin endpoint for advancing order statuses (`PLACED` → `CONFIRMED` → `PROCESSING` → `SHIPPED` → `DELIVERED` / `CANCELLED`).

---

### 🚧 Ongoing / Planned Features

#### Razorpay Online Payments — `Ongoing`

Branch: `feat/razorpay-payment`

**Completed:**
- Payment model and database migrations.
- Razorpay Python SDK configuration.
- Razorpay order initialization with receipt-based duplicate-order recovery.
- 10-minute stock reservation expiry using `reservation_expires_at`.
- Payment status-progression guard.
- Management command for handling expired unpaid Razorpay orders.

**Remaining:**
- Razorpay payment signature verification endpoint.
- Razorpay webhook handler.
- Retry payment endpoint for unpaid orders.
- Refund handling for eligible paid-order cancellations.
- Razorpay Checkout integration in the React frontend, including CheckoutPage, OrderConfirmationPage, and OrderDetailsPage.

#### Admin Order Management — `Planned`

- Admin order listing, search, and filtering.
- Detailed order information.
- Order status management through the admin interface.
- Backend order status update API is already implemented.

#### Customer Return Requests — `Planned`

- Allow customers to request returns for eligible delivered orders.
- Return request validation and status management.

#### Admin Returns & Refunds — `Planned`

- Admin review and management of customer return requests.
- Refund processing for eligible cancellations and accepted returns.
- Refund credits to the customer's wallet.

#### VECTIS Wallet — `Planned`

- Wallet balance management.
- Wallet transaction history.
- Wallet integration with checkout.
- Refund credits to customer wallets.

#### Admin Dashboard & Analytics — `Planned`

- Dedicated admin dashboard.
- Sales and revenue analytics.
- Order and customer statistics.
- Product performance analytics.

---

## 🛠 Tech Stack

### Backend

| Technology | Purpose |
|---|---|
| Python 3.12+ | Programming language |
| Django 6.1.3 | Backend framework |
| Django REST Framework 3.18.3 | REST API development |
| PostgreSQL | Relational database |
| psycopg 3.3.8 | PostgreSQL database adapter |
| Simple JWT 5.5.1 | JWT authentication |
| bcrypt 5.0.0 | Password hashing support |
| google-auth 2.62.2 | Google OAuth verification |
| Cloudinary 1.47.0 | Cloud media management |
| Pillow 13.0.0 | Image processing |
| Razorpay 2.0.1 | Online payment integration (ongoing) |
| django-environ 0.14.0 | Environment configuration |
| django-cors-headers 4.9.0 | CORS configuration |

### Frontend

| Technology | Purpose |
|---|---|
| React 19.3.1 | Frontend library |
| Vite 8.3.6 | Development server and build tool |
| React Router DOM 7.18.5 | Client-side routing |
| Tailwind CSS v4 | Styling |
| Axios 1.21.0 | HTTP client |
| lucide-react | Icons |
| react-toastify | Notifications |
| react-easy-crop | Image cropping |
| @dnd-kit/core | Drag-and-drop interactions |
| @dnd-kit/sortable | Sortable image galleries |

---

## 📁 Project Structure

```text
VECTIS/
│
├── backend/
│   ├── cart/                 # Shopping cart & item validation
│   ├── catalog/              # Brands, Categories, UK Sizes
│   ├── checkout/             # Checkout summary, shipping & coupon calculation
│   ├── common/
│   │   └── services/         # Shared Cloudinary upload/delete helpers
│   ├── config/               # Django settings, root URLs, exception handler
│   ├── coupons/              # Coupon models & admin CRUD
│   ├── orders/               # Orders, OrderItems, OrderAddress, Payments,
│   │                         # Razorpay integration & expiry command
│   ├── products/             # Products, Colours, Images, Variants & public APIs
│   ├── users/                # Custom User, Authentication, OTP, Email,
│   │                         # Password Reset & Addresses
│   ├── wishlist/             # User wishlist
│   ├── manage.py
│   └── requirements.txt
│
└── frontend/
    ├── public/
    ├── src/
    │   ├── assets/           # Icons & static images
    │   ├── components/
    │   │   ├── admin/        # Admin sidebar, header, forms & tables
    │   │   ├── common/       # Navbar, Footer, SmartImage, inputs,
    │   │   │                 # pagination, cropper & route guards
    │   │   ├── home/         # Home page sections
    │   │   └── user/         # Address, Checkout, Profile & Account
    │   ├── context/          # AuthContext, CartContext, WishlistContext
    │   ├── layouts/          # UserLayout, AdminLayout, AuthLayout
    │   ├── pages/
    │   │   ├── admin/        # Customers, Brands, Categories,
    │   │   │                 # Sizes, Products & Coupons
    │   │   ├── auth/         # Login, Register, OTP, Password Reset
    │   │   └── user/         # Storefront, Product, Cart, Wishlist,
    │   │                     # Checkout, Orders & Account
    │   ├── routes/           # AppRouter
    │   ├── services/         # Axios instance & domain API services
    │   ├── styles/           # Tailwind entry styles
    │   ├── utils/            # Image crop helper
    │   ├── App.jsx
    │   └── main.jsx
    │
    ├── index.html
    ├── package.json
    └── vite.config.js
```

---

## 🧠 Key Engineering Highlights

### 1. Concurrency-Safe Inventory & Order Placement

- Critical operations use `transaction.atomic()` and `select_for_update()` to prevent race conditions during cart updates, order creation, inventory reservation, and coupon usage.
- Relevant rows, including cart items, product variants, addresses, and coupons, are locked in deterministic ID order where applicable.

### 2. Two-Stage Stock Lifecycle

The inventory system separates stock reservation from physical stock deduction.

- **Reservation:** Order placement increases `ProductVariant.reserved_quantity`.
- **Stock Availability:** Available stock is calculated as:

  ```python
  available_stock = stock_quantity - reserved_quantity
  ```

- **Stock Deduction:** Physical `stock_quantity` is deducted when an order transitions to `SHIPPED`.
- **Stock Release:** Reserved quantities are released when orders or individual items are cancelled, or eligible unpaid Razorpay orders expire.

### 3. Razorpay Payment Reservation & Expiry

- Online payment orders use a 10-minute stock reservation window.
- Expired unpaid orders are handled by a management command that releases reserved inventory and updates payment/order statuses.
- Payment success must be protected against expiry-related race conditions to prevent successfully paid orders from being incorrectly cancelled.

### 4. Immutable Order Snapshots

- `OrderItem` and `OrderAddress` store snapshots of product metadata, images, prices, and delivery address details at purchase time.
- Historical order information remains unchanged even if the original product or customer address is updated later.

### 5. Dynamic Recalculation on Partial Cancellations

- Individual order-item cancellation releases the corresponding inventory reservation.
- `recalculate_order_amounts()` recalculates subtotal, shipping charges, and coupon eligibility.
- Coupon redemption is removed if the remaining order subtotal no longer satisfies the coupon's minimum order amount.

### 6. Secure Cookie-Based Authentication

- JWT access and refresh tokens are stored in HttpOnly cookies.
- CSRF protection is applied to unsafe requests.
- Axios handles token refresh and queues concurrent requests during refresh.
- Password reset versioning supports session invalidation after password changes or resets.

### 7. Cloudinary Media Management

- Product, colour, brand, category, and user avatar images are managed through Cloudinary.
- Shared media service helpers handle image uploads and deletion.
- Product colour galleries support sortable images and image cropping.

---

## 🔒 Security

- **Password Security:** Passwords are stored using Django's password hashing framework.
- **JWT Authentication:** Access and refresh tokens are stored in HttpOnly cookies.
- **CSRF Protection:** Unsafe requests are protected using Django CSRF validation.
- **Google OAuth:** Google ID tokens are verified on the backend.
- **Email Verification:** OTP-based email verification with expiry, resend cooldowns, and attempt limits.
- **Rate Limiting:** DRF throttling protects authentication and API endpoints.
- **Role-Based Access Control:** Separate permissions for USER and ADMIN roles.
- **Session Invalidation:** Password reset versioning invalidates existing sessions after password changes.
- **Inventory Safety:** Database transactions and row-level locking protect critical inventory and order operations.

---

## 📡 API Overview

All endpoints are served under `/api/v1/`.

| Module | Base Path | Key Endpoints / Capabilities |
|---|---|---|
| **Auth & Users** | `/api/v1/` | `auth/register/`, `auth/email/verify/`, `auth/email/resend-otp/`, `auth/login/`, `auth/google/`, `auth/token/refresh/`, `auth/logout/`, `auth/csrf/`, `auth/me/`, `auth/me/avatar/`, `auth/complete-profile/`, `auth/forgot-password/`, `auth/reset-password/`, `auth/change-password/`, `auth/change-email/`, `addresses/`, `admin/users/` |
| **Catalog** | `/api/v1/catalog/` | Public `brands/`, `categories/`; Admin `admin/brands/`, `admin/categories/`, `admin/sizes/` |
| **Products** | `/api/v1/` | Public `products/` (supports `search`, `brand`, `category`, `min_price`, `max_price`, `ordering`); Admin `admin/products/`, `admin/product-categories/`, `admin/product-colours/`, `admin/product-colour-images/`, `admin/product-variants/` |
| **Cart** | `/api/v1/cart/` | `GET/DELETE /`, `GET validate/`, `POST items/`, `PATCH/DELETE items/<item_id>/` |
| **Wishlist** | `/api/v1/wishlist/` | `GET /`, `POST items/`, `DELETE items/<item_id>/` |
| **Coupons** | `/api/v1/coupons/` | Admin `admin/` — CRUD, status toggle, soft deletion |
| **Checkout** | `/api/v1/checkout/` | `POST summary/` — cart, address, shipping, and coupon validation |
| **Orders** | `/api/v1/orders/` | `GET/POST /`, `GET <order_id>/`, `POST <order_id>/cancel/`, `POST <order_id>/items/<item_id>/cancel/`, `PATCH admin/<order_id>/status/` |

**Note:** Razorpay payment endpoints are currently under development and will be documented here once the integration is completed.

---

## ⚙️ Getting Started

### Prerequisites

Make sure the following are installed:

- **Python** 3.12+
- **PostgreSQL**
- **Node.js** 20.19+ or 22.12+
- **npm**
- Cloudinary account and API credentials.
- Brevo SMTP credentials (or Django console email backend for local development).
- Google OAuth Client ID.
- Razorpay Test API keys (for online payment integration).

### Clone the Repository

```bash
git clone <repository-url>
cd VECTIS
```

### Backend Setup

**1. Navigate to the backend directory and create a virtual environment.**

```bash
cd backend
python -m venv .venv
```

**2. Activate the virtual environment.**

Windows (PowerShell):

```powershell
.\.venv\Scripts\Activate.ps1
```

macOS/Linux:

```bash
source .venv/bin/activate
```

**3. Install dependencies.**

```bash
pip install -r requirements.txt
```

**4. Create the backend environment file.**

Create a `.env` file inside the `backend/` directory using the variables listed in the Environment Variables section.

> **Note:** `backend/config/settings.py` loads all listed environment variables on startup without defaults. Even for local development (for example, when using `django.core.mail.backends.console.EmailBackend`), ensure all keys are defined in `backend/.env` (placeholder values can be used for integrations you are not actively testing).

**5. Create the PostgreSQL database.**

Create a database matching your `DB_NAME` environment variable.

**6. Apply database migrations.**

```bash
python manage.py migrate
```

**7. Create an admin user.**

```bash
python manage.py createsuperuser
```

The custom user manager automatically sets `role="ADMIN"`, `is_staff=True`, `is_superuser=True`, and `is_email_verified=True` (required for admin access) and prompts for `email`, `first_name`, `last_name`, `phone`, and `password`.

**8. Start the Django development server.**

```bash
python manage.py runserver
```

Backend runs by default at:

```text
http://127.0.0.1:8000/
```

### Frontend Setup

**1. Navigate to the frontend directory.**

```bash
cd frontend
```

**2. Install dependencies.**

```bash
npm install
```

**3. Create the frontend environment file.**

Create a `.env` file inside the `frontend/` directory using the variables listed in the Environment Variables section.

**4. Start the Vite development server.**

```bash
npm run dev
```

Frontend runs by default at:

```text
http://localhost:5173/
```

**5. Build and lint checks.**

Production build:

```bash
npm run build
```

Lint:

```bash
npm run lint
```

---

## 🔐 Environment Variables

### `backend/.env`

```env
# Django Core
SECRET_KEY=your-django-secret-key
DEBUG=True
FRONTEND_URL=http://localhost:5173
JWT_SIGNING_KEY=your-jwt-signing-key

# PostgreSQL
DB_NAME=vectis_db
DB_USER=postgres
DB_PASSWORD=your-db-password
DB_HOST=localhost
DB_PORT=5432

# Cloudinary
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-cloudinary-api-key
CLOUDINARY_API_SECRET=your-cloudinary-api-secret

# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com

# Razorpay
RAZORPAY_KEY_ID=your-razorpay-key-id
RAZORPAY_KEY_SECRET=your-razorpay-key-secret

# Email (Brevo SMTP)
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp-relay.brevo.com
EMAIL_PORT=587
EMAIL_USE_TLS=True
EMAIL_USE_SSL=False
EMAIL_HOST_USER=your-smtp-user
EMAIL_HOST_PASSWORD=your-smtp-password
DEFAULT_FROM_EMAIL=noreply@yourdomain.com
```

### `frontend/.env`

```env
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
```

**Important:**

- Never commit `.env` files or expose API secrets in the repository.
- Use appropriate production credentials and secure settings before deployment.
- Frontend environment variables prefixed with `VITE_` are exposed to the browser and must never contain private secrets.
- Make sure your Google OAuth configuration allows the frontend origin used during development.

---

## 🕒 Management Commands

### Expire Unpaid Razorpay Orders

Cancels eligible Razorpay orders whose 10-minute `reservation_expires_at` window has expired without successful payment.

The command:

- Identifies expired unpaid Razorpay orders.
- Safely releases reserved stock back to `ProductVariant`.
- Updates the corresponding pending payment records to `FAILED`.
- Updates eligible order statuses to `CANCELLED`.
- Protects successfully paid orders from being incorrectly cancelled.

Run manually using:

```bash
python manage.py expire_razorpay_orders
```

**Note:** In production, this command should be executed periodically through a scheduled task or job scheduler. Running the command manually does not automatically schedule it.

---

## 📌 Project Status

VECTIS is actively under development. Core authentication, storefront, catalog, product management, cart, wishlist, checkout, coupon management, and COD order workflows have been implemented.

Online payment integration and additional order-management features are being developed incrementally.

