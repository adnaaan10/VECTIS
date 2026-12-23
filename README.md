# VECTIS — Football Boots E-Commerce Platform

**VECTIS** is a full-stack e-commerce web application built for browsing and purchasing football boots. It pairs a **Django REST Framework + PostgreSQL** backend with a **React 19 + Vite + Tailwind CSS v4** frontend.

The platform covers the complete e-commerce lifecycle: email OTP and Google OAuth authentication with HttpOnly JWT cookies and CSRF protection, Cloudinary media management, multi-colour and UK-size variant catalogs, concurrency-safe inventory reservation, coupons, checkout, three payment methods (Cash on Delivery, VECTIS Wallet, and Razorpay in test mode), order cancellations, customer return requests, wallet-based refunds, ReportLab PDF invoices, and an admin management portal with an operational dashboard.

---

## Table of Contents

- [Live Application](#live-application)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Key Engineering Highlights](#key-engineering-highlights)
- [Authentication and Security](#authentication-and-security)
- [Payment Integration](#payment-integration)
- [API Overview](#api-overview)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Setup](#backend-setup)
  - [Frontend Setup](#frontend-setup)
- [Environment Variable Configuration](#environment-variable-configuration)
- [Production Deployment Architecture](#production-deployment-architecture)
- [Scheduled Tasks](#scheduled-tasks)
- [Future Improvements](#future-improvements)

---

## Live Application

| Service | URL |
|---|---|
| **Frontend Storefront & Admin** | https://vectis.adnan.live |
| **Backend API Base URL** | https://api.adnan.live/api/v1/ |

> **Note:** Online payments via Razorpay are currently configured for **test mode**.

---

## Key Features

### Customer Storefront & Discovery

- **Home Storefront:** Hero banner, brand showcase, category section, featured boots, fresh arrivals, and promotional banner.
- **Catalog Browsing:** Dedicated Brands, Categories, New Arrivals, and Boots listing pages with search, brand/category/price filtering (`min_price`, `max_price`), sorting, and pagination (9 products per page by default).
- **Product Details:** Multi-colour and UK-size variant selection, real-time stock availability checks, primary and gallery images, and interactive image zoom preview (`ProductImageZoom`).
- **Wishlist & Cart:** Persistent wishlist (product-level) and variant-based shopping cart (maximum 10 units per variant) with live validation against product, colour, size, and available stock status.

### Checkout, Payments & Wallet

- **Checkout Summary:** Delivery address selection (or inline address creation), subtotal and shipping calculation (free shipping at ₹7,000 or above; otherwise ₹60), and coupon validation.
- **Coupons:** Manual coupon entry plus an available-coupons modal (`GET /api/v1/checkout/coupons/`) listing eligible coupons sorted by estimated discount, expiry date, and code.
- **Three Payment Methods:** Cash on Delivery (`COD`), VECTIS Wallet (`WALLET`), and Razorpay (`RAZORPAY`, currently configured in test mode).
- **VECTIS Wallet:** Automatic wallet provisioning, live balance display on checkout, paginated transaction ledger, and idempotent credits for eligible refunds (no wallet top-up/recharge endpoint is implemented; wallets are funded via refunds).

### Orders, Returns & Invoices

- **Order Management:** Order placement with immutable product and delivery address snapshots, order history, detailed order tracking, full-order cancellation, and individual item cancellation while orders are in `PLACED`, `CONFIRMED`, or `PROCESSING` status.
- **Customer Return Requests:** Submit return requests for active items on `DELIVERED` orders with a required reason and optional image upload stored on Cloudinary, plus a dedicated My Returns history page.
- **PDF Invoices:** Downloadable A4 PDF invoices (`INV-<order_number>.pdf`) generated in memory with ReportLab, formatted in IST (`Asia/Kolkata`) using active order items only. Available for non-cancelled orders with payment status `PAID`, `PARTIALLY_REFUNDED`, or `REFUNDED`.

### Authentication & Account Management

- **Email & Password Registration:** Registration with hashed 6-digit email OTP verification (`5-minute` expiry, `60-second` resend cooldown, maximum `5` attempts, and maximum `3` resends) sent via Brevo SMTP.
- **Google OAuth Sign-In:** Google Identity Services ID token verification on the backend with profile completion modal for missing user details.
- **Account Management:** Forgot/reset password using time-limited signed tokens (`5-minute` expiry with pre-validation endpoint), change password, change email with OTP verification, avatar upload and cropping via Cloudinary, and multiple saved delivery addresses with a single default address constraint.

### Admin Panel

- **Operational Dashboard:** KPI summary cards (net total revenue, total orders, total customers, non-deleted products), rolling 7-day daily sales & orders overview bar chart (IST), low-stock alerts (top 10 sellable active variants with available stock `<= 5`), and 5 most recent orders.
- **Customer Management:** Paginated customer listing, search, and account activation/deactivation.
- **Catalog Management:** Manage Brands (with logos), Categories (with images and unique codes), and UK Sizes.
- **Product Management:** Multi-step setup for products, category links, colour variants, drag-and-drop sortable image galleries (`@dnd-kit`), image cropping (`react-easy-crop`), bulk/individual UK size variants, pricing overrides, stock tracking, publishing readiness validation, deactivation/reactivation, soft deletion, and restoration.
- **Coupon Management:** Create, edit, activate/deactivate, and soft-delete percentage or fixed-amount coupons with minimum order amount, percentage-only discount cap, validity window, total usage limit, and per-user usage limit.
- **Order Management:** Searchable, filterable (by order and payment status), sortable admin order listing, detailed order view, and status transitions (`PLACED` → `CONFIRMED` → `PROCESSING` → `SHIPPED` → `DELIVERED` / `CANCELLED`).
- **Returns & Refunds Management:** Filterable and searchable return request listing, detail view (including uploaded evidence image), review workflow (`APPROVED` / `REJECTED`), and completion (`COMPLETED`) that restores variant stock and issues eligible wallet refunds.

---

## Technology Stack

### Backend

| Technology | Version | Purpose |
|---|---|---|
| Python | 3.14.4 (prod) / 3.12+ | Programming language |
| Django | 6.1.3 | Backend web framework |
| Django REST Framework | 3.18.3 | REST API development |
| PostgreSQL | 18.7 (prod) | Relational database |
| psycopg / psycopg-binary | 3.3.8 | PostgreSQL adapter |
| Redis / redis-py | 8.0.5 (prod) / 6.4.0 | Shared cache & throttling backend in production |
| Gunicorn | 27.0.1 | WSGI application server |
| Simple JWT | 5.5.1 | JWT authentication & refresh token blacklisting |
| PyJWT | 2.15.1 | Token encoding/decoding |
| bcrypt | 5.0.0 | Primary password hashing (`BCryptPasswordHasher`) |
| cryptography | 50.0.2 | Cryptographic primitives |
| google-auth | 2.62.2 | Google OAuth ID token verification |
| Razorpay Python SDK | 2.0.1 | Online payment integration (test mode) |
| Cloudinary | 1.47.0 | Cloud media upload and deletion |
| Pillow | 13.0.0 | Image processing |
| ReportLab | 5.1.3 | In-memory PDF invoice generation |
| django-environ | 0.14.0 | Environment variable configuration |
| django-cors-headers | 4.9.0 | CORS policy and exposed headers |

### Frontend

| Technology | Version | Purpose |
|---|---|---|
| React | 19.3.1 | UI library |
| Vite | 8.3.6 | Dev server and build tool |
| React Router DOM | 7.18.5 | Client-side routing |
| Tailwind CSS | 4.3.5 | Utility-first styling (`@tailwindcss/vite`) |
| Axios | 1.21.0 | HTTP client with CSRF & token-refresh interceptors |
| lucide-react | 1.70.0 | Icon library |
| react-toastify | 11.2.0 | Toast notifications |
| react-easy-crop | 6.2.5 | Image cropping |
| @dnd-kit/core & sortable | 6.3.1 / 10.0.0 | Drag-and-drop sortable image galleries |

---

## System Architecture

```mermaid
flowchart LR
    Browser["User Browser"] --> Vercel["Vercel<br/>(vectis.adnan.live)<br/>React 19 + Vite SPA"]
    Browser -->|"HTTPS API + Cookies<br/>(X-CSRFToken)"| Nginx["Nginx 1.28.3<br/>(api.adnan.live)<br/>Let's Encrypt / Certbot SSL"]

    subgraph EC2["AWS EC2 (Ubuntu 26.04.1 LTS)"]
        Nginx -->|"/static/"| Static["Django Staticfiles"]
        Nginx -->|"Reverse Proxy"| Gunicorn["Gunicorn 27.0.1<br/>(WSGI)"]
        Gunicorn --> Django["Django 6.1.3 + DRF<br/>(Python 3.14.4)"]
        Django --> Postgres["PostgreSQL 18.7"]
        Django --> Redis["Redis 8.0.5<br/>(Cache & Throttling)"]
        Cron["cron (* * * * *)<br/>Independent CLI"] -->|"Executes"| ExpiryCmd["python manage.py<br/>expire_razorpay_orders<br/>(loads Django independently<br/>of Gunicorn)"]
        ExpiryCmd -->|"Direct Django ORM"| Postgres
        ExpiryCmd -.->|"Filtered output"| CronLog["/var/log/vectis-expiry.log"]
    end

    Django --> Cloudinary["Cloudinary<br/>(Media Storage)"]
    Django --> Razorpay["Razorpay API<br/>(Test Mode)"]
    Django --> Brevo["Brevo SMTP<br/>(OTP & Reset Emails)"]
    Django --> Google["Google Identity<br/>(ID Token Verification)"]
    Browser --> RazorpayCheckout["Razorpay Checkout JS"]
```

---

## Project Structure

```text
VECTIS/
├── README.md
├── backend/
│   ├── cart/                 # Shopping cart & live variant/stock validation
│   ├── catalog/              # Brands, Categories, UK Sizes (public & admin APIs)
│   ├── checkout/             # Checkout summary, shipping & available coupons
│   ├── common/
│   │   └── services/         # Shared Cloudinary upload/delete helpers
│   ├── config/               # Django settings, root URLs, WSGI, ASGI, exception handler
│   ├── coupons/              # Coupon model & admin ViewSet (list/create/retrieve/patch, status, soft delete)
│   ├── dashboard/            # Admin KPIs, 7-day sales overview, low-stock & recent orders
│   ├── orders/
│   │   ├── management/
│   │   │   └── commands/     # expire_razorpay_orders command
│   │   ├── invoice_service.py # ReportLab A4 PDF invoice generation
│   │   ├── razorpay_client.py # Razorpay SDK client initialization
│   │   ├── return_services.py # Return eligibility, status transitions & completion refunds
│   │   ├── services.py       # Order creation, stock lifecycle, cancellations, Razorpay
│   │   └── utils.py          # Order number generator (VCT-YYYYMMDD-XXXXXXXX)
│   ├── products/             # Products, Categories, Colours, Images, Variants & public APIs
│   ├── users/
│   │   ├── services/         # Brevo email, OTP & password reset token services
│   │   ├── authentication.py # CookieJWTAuthentication + CSRF check + reset-token validator
│   │   ├── managers.py       # Custom UserManager (create_user / create_superuser)
│   │   └── permissions.py    # IsAdminRole permission
│   ├── wallet/               # Wallet balance & immutable append-only ledger
│   ├── wishlist/             # User wishlist
│   ├── manage.py
│   └── requirements.txt
└── frontend/
    ├── public/
    ├── src/
    │   ├── assets/images/    # Static local images
    │   ├── components/
    │   │   ├── admin/        # Sidebar, header, dashboard/catalog/coupon/order/product/return UI
    │   │   ├── common/       # Navbar, Footer, SmartImage, ImageZoom, cropper, route guard
    │   │   ├── home/         # Hero, Brands, Categories, Featured, Fresh, PromoBanner
    │   │   └── user/         # Address, Checkout, AvailableCoupons, PaymentFailed, Returns, Profile
    │   ├── context/          # AuthContext, CartContext, WishlistContext
    │   ├── layouts/          # UserLayout, AdminLayout, AuthLayout
    │   ├── pages/
    │   │   ├── admin/        # Dashboard, Customers, Catalog, Products, Orders, Returns, Coupons
    │   │   ├── auth/         # Login, Register, VerifyEmail, ForgotPassword, ResetPassword
    │   │   └── user/         # Storefront, Product, Cart, Wishlist, Checkout, Orders, Returns, Wallet, Account
    │   ├── routes/           # AppRouter
    │   ├── services/         # Axios client (api.js) & domain API services
    │   ├── styles/           # Tailwind v4 entry styles
    │   ├── utils/            # cropImage.js, errors.js, razorpay.js
    │   ├── App.jsx
    │   └── main.jsx
    ├── index.html
    ├── package.json
    ├── vercel.json           # SPA rewrite rule for React Router
    └── vite.config.js
```

---

## Key Engineering Highlights

### 1. Concurrency-Safe Transactions & Row Locking

- Critical operations execute inside `transaction.atomic()` using `select_for_update()` to prevent race conditions during order placement, inventory reservation, coupon usage checks, wallet debits/credits, cancellations, and return completions.
- Multiple rows (such as product variants) are locked in deterministic ID order to avoid deadlocks.

### 2. Two-Stage Stock Lifecycle

Inventory separates reservation from physical deduction, enforced by database constraint `reserved_quantity <= stock_quantity`:

- **Order Placement:** Reserves stock by increasing `ProductVariant.reserved_quantity`.
- **Availability Calculation:** `available_stock = stock_quantity - reserved_quantity`.
- **Shipment (`SHIPPED`):** Deducts physical `stock_quantity` and consumes `reserved_quantity`.
- **Cancellation / Expiry:** Releases `reserved_quantity`.
- **Completed Return:** Restores returned units back to `stock_quantity` and increments `OrderItem.returned_quantity`.

### 3. Immutable Order Snapshots & Cancellation Recalculation

- `OrderItem` and `OrderAddress` persist purchase-time snapshots of product metadata, image `public_id`, SKU, colour, UK size, pricing, and delivery address so historical orders never drift when catalog or user records change.
- Cancelling an individual item releases its reservation and calls `recalculate_order_amounts()`. When active items remain, the coupon discount is recalculated (or removed if the remaining subtotal falls below `minimum_order_amount`), and the **original `shipping_charge` is preserved**.
- Cancelling the last active item cancels the entire order and releases the coupon redemption from active usage counts.

### 4. Immutable Append-Only Wallet Ledger

- `Wallet` enforces a non-negative balance via a PostgreSQL check constraint (`wallet_balance_non_negative`).
- `WalletTransaction` blocks ORM updates and deletions (`save`, `delete`, queryset `update`, `bulk_update`, `delete`), validates balance arithmetic at the database layer (`wallet_tx_balance_arithmetic_valid`), and enforces a unique `idempotency_key` to prevent duplicate debits or refunds.

### 5. Razorpay Reservation Expiry & Late-Capture Handling

- Razorpay orders hold reserved inventory for **10 minutes** (`reservation_expires_at`).
- If payment verification detects a captured payment **after** the reservation window has expired (or after the order was cancelled), the backend records the payment, ensures the order is cancelled, and credits an idempotent refund to the customer's wallet.

### 6. In-Memory PDF Invoices & Cross-Origin Filenames

- `orders/invoice_service.py` builds A4 PDF invoices in memory using ReportLab (`INV-<order_number>.pdf`) with XML-escaped dynamic text, IST timestamps, `Rs.` formatting, and active items only.
- `CORS_EXPOSE_HEADERS = ["Content-Disposition"]` exposes the download filename header to the React frontend.

### 7. Cloudinary Media Management

- Shared upload/delete helpers live in `backend/common/services/cloudinary_service.py` (with `invalidate=True` on deletes).
- Media folders used across the backend: `vectis/avatars`, `vectis/brands`, `vectis/categories`, `vectis/products/colours`, and `vectis/returns`.

### 8. Admin Dashboard Net Revenue Calculation

- `dashboard/services.py` computes net revenue as total `SUCCESS` `Payment` amounts minus order-linked wallet refund credits (`ORDER_CANCELLATION_REFUND`, `ITEM_CANCELLATION_REFUND`, `RETURN_REFUND`).
- Daily revenue and order counts cover the rolling last 7 days in `Asia/Kolkata`, zero-filling inactive dates.

---

## Authentication and Security

- **Password Hashing:** `BCryptPasswordHasher` is configured as the primary hasher, with `PBKDF2PasswordHasher` as a fallback, alongside Django's built-in validators and a custom `PasswordStrengthValidator` (minimum length 8).
- **HttpOnly JWT Cookies:** `access_token` (30-minute lifetime) and `refresh_token` (7-day lifetime), signed with `HS256` using `JWT_SIGNING_KEY`, are stored in cookies with `HttpOnly=True`, `SameSite="Lax"`, and `Secure=not DEBUG`. Because `vectis.adnan.live` and `api.adnan.live` share the same registrable domain (`adnan.live`), `SameSite="Lax"` supports credentialed requests across them.
- **Token Refresh & Logout:** Axios (`frontend/src/services/api.js`) uses a single-flight `refreshPromise` so concurrent `401` responses share one refresh call, dispatching `auth:session-expired` if refresh fails. `LogoutView` blacklists the refresh token via `rest_framework_simplejwt.token_blacklist`. (`ROTATE_REFRESH_TOKENS` and `BLACKLIST_AFTER_ROTATION` are both `False`.)
- **Session Invalidation:** Access tokens (`CookieJWTAuthentication`), refresh tokens (`CustomTokenRefreshSerializer`), and password-reset tokens (`validate_reset_token`) all check `user.password_reset_version`, immediately invalidating older sessions after password changes or resets. Requesting a password-reset link (`generate_password_reset_link`) also increments `user.password_reset_version`.
- **CSRF Protection:** `CookieJWTAuthentication` enforces Django CSRF checks on authenticated requests. Public auth endpoints decorated with `@method_decorator(csrf_protect, name="dispatch")` are `RegisterUserView`, `VerifyEmailView`, `ResendOTPView`, `LoginView`, `CustomTokenRefreshView`, `LogoutView`, and `GoogleAuthenticationView` (`csrf_token_view` uses `@ensure_csrf_cookie`). The password-reset endpoints (`ForgotPasswordView`, `ResetPasswordView`, and `ValidResetPasswordTokenView`) do **not** carry the `@csrf_protect` decorator. `CSRF_COOKIE_HTTPONLY=False`, `CSRF_COOKIE_SAMESITE="Lax"`, `CSRF_COOKIE_SECURE=not DEBUG`. Axios fetches `/api/v1/auth/csrf/` and attaches `X-CSRFToken` on `post`, `put`, `patch`, and `delete` requests.
- **Google OAuth:** Verifies Google ID tokens server-side using `google-auth` against `GOOGLE_CLIENT_ID`.
- **OTP Protection:** 6-digit OTPs are generated via `secrets.randbelow()` and stored hashed; enforced with 5-minute expiry, 60-second resend cooldown, max 5 attempts, and max 3 resends.
- **Rate Limiting (DRF Throttling):** Backed by `LocMemCache` when `DEBUG=True` and Redis (`REDIS_URL`) when `DEBUG=False`:
  - General: `anon: 30/minute`, `user: 100/minute`
  - Auth scopes: `login: 5/minute`, `register: 5/hour`, `verify_otp: 5/minute`, `resend_otp: 3/minute`, `forgot_password: 3/minute`, `reset_password: 5/minute`
- **Role-Based Access Control:** Customer management endpoints (`admin/users/`) check `IsAdminRole` (`role == "ADMIN"`); admin endpoints across `catalog`, `products`, `coupons`, `orders`, and `dashboard` check DRF's `IsAdminUser` (`is_staff=True`). `createsuperuser` sets both.
- **Production Hardening (`DEBUG=False`):** `SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")`, `SECURE_SSL_REDIRECT = True`, `SECURE_HSTS_SECONDS = 31536000`, `SESSION_COOKIE_SECURE = True`, `CSRF_COOKIE_SECURE = True`, and `SECURE_CONTENT_TYPE_NOSNIFF = True`.

---

## Payment Integration

VECTIS supports three payment methods at checkout:

| Method | Flow Summary |
|---|---|
| **Cash on Delivery (`COD`)** | Creates a `PENDING` payment record. When the order transitions to `DELIVERED`, the COD payment is marked `SUCCESS` and `order.payment_status` becomes `PAID`. |
| **VECTIS Wallet (`WALLET`)** | Immediately debits the customer's wallet inside the order transaction using idempotency key `order_payment:<order_id>`, marks the order `PAID`, and records a `SUCCESS` payment. |
| **Razorpay (`RAZORPAY` — test mode)** | Creates an order with a 10-minute stock reservation (`reservation_expires_at`), initializes/recovers a Razorpay order using `receipt = str(payment.id)`, opens Razorpay Checkout (`checkout.razorpay.com/v1/checkout.js`) on the client, and verifies payment server-side. |

### Razorpay Payment Lifecycle

```mermaid
sequenceDiagram
    participant U as Customer Browser
    participant FE as React Frontend
    participant BE as Django API (Gunicorn)
    participant Cron as Cron Job (CLI Process)
    participant DB as PostgreSQL
    participant RZP as Razorpay API (Test Mode)

    U->>FE: Place order (RAZORPAY)
    FE->>BE: POST /api/v1/orders/
    BE->>DB: Lock cart & variants, reserve stock (10m)
    BE->>RZP: Recover by receipt or create order
    RZP-->>BE: razorpay_order_id
    BE-->>FE: Order + Razorpay checkout payload
    FE->>RZP: Open Razorpay Checkout modal

    alt Payment succeeds
        RZP-->>FE: payment_id, order_id, signature
        FE->>BE: POST /api/v1/orders/{id}/verify-payment/
        BE->>BE: Verify HMAC signature
        BE->>RZP: payment.fetch (confirm captured, amount, currency)
        BE->>DB: Record PAID (or late-capture cancelled + wallet refund)
        BE-->>FE: Payment result
    else Payment fails
        RZP-->>FE: Failure callback
        FE->>BE: POST /api/v1/orders/{id}/payment-failed/
        BE->>RZP: payment.fetch (confirm status == failed)
        BE->>DB: Sync FAILED status
        BE-->>FE: Synced FAILED status (retry available within 10m)
    else Reservation expires unpaid
        Note over Cron: Scheduled every minute (* * * * *)<br/>outside Gunicorn / web API
        Cron->>Cron: Launch python manage.py expire_razorpay_orders
        Cron->>DB: Lock expired orders & payments via Django ORM,<br/>release stock, cancel order, fail pending payments
    end
```

- **No Webhook Endpoint:** Payment verification and failure synchronization are performed server-side against Razorpay's API after frontend callbacks (no webhook handler is registered in the backend).
- **Retry Payment:** Customers can retry unpaid non-cancelled Razorpay orders via `POST /api/v1/orders/<order_id>/retry-payment/` while the 10-minute stock reservation remains active.
- **Refunds:** Eligible cancellations and completed returns for `RAZORPAY` and `WALLET` orders are credited idempotently to the customer's VECTIS Wallet (proportional coupon-adjusted net item value, excluding shipping, for partial cancellations/returns).

---

## API Overview

All endpoints are served under `/api/v1/`.

### Auth, Users & Addresses (`users`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/auth/csrf/` | Public | Set and return CSRF token |
| `POST` | `/auth/register/` | Public | Register account and send email OTP (`register` throttle) |
| `POST` | `/auth/email/verify/` | Public | Verify registration OTP (`verify_otp` throttle) |
| `POST` | `/auth/email/resend-otp/` | Public | Resend registration OTP (`resend_otp` throttle) |
| `POST` | `/auth/login/` | Public | Authenticate and set JWT cookies (`login` throttle) |
| `POST` | `/auth/google/` | Public | Sign in with Google ID token |
| `POST` | `/auth/token/refresh/` | Public | Refresh access token from refresh cookie |
| `POST` | `/auth/logout/` | Public | Blacklist refresh token and clear cookies |
| `POST` | `/auth/forgot-password/` | Public | Send password reset link (`forgot_password` throttle) |
| `POST` | `/auth/reset-password/validate/` | Public | Validate a password reset token |
| `POST` | `/auth/reset-password/` | Public | Reset password & bump `password_reset_version` (`reset_password` throttle) |
| `GET`, `PATCH` | `/auth/me/` | Auth | Retrieve or update current user profile |
| `PUT`, `DELETE` | `/auth/me/avatar/` | Auth | Upload or remove user avatar on Cloudinary |
| `PATCH` | `/auth/complete-profile/` | Auth | Complete missing profile details (e.g., after Google OAuth) |
| `POST` | `/auth/change-password/` | Auth | Change password, bump `password_reset_version`, and clear auth cookies |
| `POST` | `/auth/change-email/` | Auth | Request email change and send OTP |
| `POST` | `/auth/verify-change-email/` | Auth | Verify email change OTP |
| `POST` | `/auth/resend-change-email-otp/` | Auth | Resend email change OTP |
| `GET`, `POST` | `/addresses/` | Auth | List or create delivery addresses |
| `GET`, `PUT`, `PATCH`, `DELETE` | `/addresses/<id>/` | Auth | Retrieve, update, or delete an address |
| `PATCH` | `/addresses/<id>/default/` | Auth | Set an address as default |
| `GET` | `/admin/users/` | `IsAdminRole` | Paginated customer list |
| `PATCH` | `/admin/users/<user_id>/<action>/` | `IsAdminRole` | Block or unblock a customer (`action`: `block` or `unblock`) |

### Catalog (`catalog`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/catalog/brands/` | Public | List active brands |
| `GET` | `/catalog/brands/<id>/` | Public | Retrieve an active brand |
| `GET` | `/catalog/categories/` | Public | List active categories |
| `GET` | `/catalog/categories/<id>/` | Public | Retrieve an active category |
| `GET`, `POST` | `/catalog/admin/brands/` | `IsAdminUser` | List or create brands |
| `GET`, `PUT`, `PATCH` | `/catalog/admin/brands/<id>/` | `IsAdminUser` | Retrieve or update a brand (no `DELETE`) |
| `PATCH` | `/catalog/admin/brands/<id>/status/` | `IsAdminUser` | Activate or deactivate a brand |
| `GET`, `POST` | `/catalog/admin/categories/` | `IsAdminUser` | List or create categories |
| `GET`, `PUT`, `PATCH` | `/catalog/admin/categories/<id>/` | `IsAdminUser` | Retrieve or update a category (no `DELETE`) |
| `PATCH` | `/catalog/admin/categories/<id>/status/` | `IsAdminUser` | Activate or deactivate a category |
| `GET`, `POST` | `/catalog/admin/sizes/` | `IsAdminUser` | List or create UK sizes |
| `GET`, `PUT`, `PATCH` | `/catalog/admin/sizes/<id>/` | `IsAdminUser` | Retrieve or update a UK size (no `DELETE`) |
| `PATCH` | `/catalog/admin/sizes/<id>/status/` | `IsAdminUser` | Activate or deactivate a UK size |

### Products (`products`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/products/featured/` | Public | List featured active products |
| `GET` | `/products/` | Public | List/filter products (`search`, `brand`, `category`, `min_price`, `max_price`, `ordering`) |
| `GET` | `/products/<id>/` | Public | Retrieve product detail with active colours, images, and variants |
| `GET`, `POST` | `/admin/products/` | `IsAdminUser` | List or create products |
| `GET` | `/admin/products/deleted/` | `IsAdminUser` | List soft-deleted products |
| `GET`, `PATCH` | `/admin/products/<id>/` | `IsAdminUser` | Retrieve or partially update a product (no `PUT`, no `DELETE`) |
| `PATCH` | `/admin/products/<id>/soft-delete/` | `IsAdminUser` | Soft-delete a product |
| `PATCH` | `/admin/products/<id>/restore/` | `IsAdminUser` | Restore a soft-deleted product |
| `PATCH` | `/admin/products/<id>/publish/` | `IsAdminUser` | Publish a product after readiness checks |
| `PATCH` | `/admin/products/<id>/deactivate/` | `IsAdminUser` | Deactivate a product |
| `PATCH` | `/admin/products/<id>/reactivate/` | `IsAdminUser` | Reactivate a product |
| `GET`, `POST` | `/admin/product-categories/` | `IsAdminUser` | List or create product-category links |
| `GET`, `DELETE` | `/admin/product-categories/<id>/` | `IsAdminUser` | Retrieve or delete a product-category link (no `PUT`, no `PATCH`) |
| `GET`, `POST` | `/admin/product-colours/` | `IsAdminUser` | List or create product colour entries |
| `GET`, `PATCH` | `/admin/product-colours/<id>/` | `IsAdminUser` | Retrieve or partially update a product colour entry (no `PUT`, no `DELETE`) |
| `GET`, `POST` | `/admin/product-colour-images/` | `IsAdminUser` | List or upload product colour gallery images |
| `POST` | `/admin/product-colour-images/reorder/` | `IsAdminUser` | Reorder gallery images for a colour |
| `GET`, `PATCH`, `DELETE` | `/admin/product-colour-images/<id>/` | `IsAdminUser` | Retrieve, partially update, or delete a colour gallery image (no `PUT`) |
| `GET` | `/admin/product-variants/` | `IsAdminUser` | List product variants (no root `POST`) |
| `POST` | `/admin/product-variants/by-colour/<colour_id>/` | `IsAdminUser` | Create variants for a product colour |
| `GET`, `PATCH` | `/admin/product-variants/<id>/` | `IsAdminUser` | Retrieve or partially update a variant (no `PUT`, no `DELETE`) |
| `PATCH` | `/admin/product-variants/<id>/status/` | `IsAdminUser` | Activate or deactivate a variant |

### Cart & Wishlist (`cart`, `wishlist`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET`, `DELETE` | `/cart/` | Auth | View or clear cart |
| `GET` | `/cart/validate/` | Auth | Validate all cart items against current catalog & stock |
| `POST` | `/cart/items/` | Auth | Add variant to cart (max 10 per variant) |
| `PATCH`, `DELETE` | `/cart/items/<item_id>/` | Auth | Update quantity or remove cart item |
| `GET` | `/wishlist/` | Auth | View wishlist |
| `POST` | `/wishlist/items/` | Auth | Add product to wishlist |
| `DELETE` | `/wishlist/items/<item_id>/` | Auth | Remove product from wishlist |

### Coupons & Checkout (`coupons`, `checkout`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET`, `POST` | `/coupons/admin/` | `IsAdminUser` | List or create coupons |
| `GET`, `PATCH` | `/coupons/admin/<id>/` | `IsAdminUser` | Retrieve or partially update a coupon (no `PUT`, no `DELETE`) |
| `PATCH` | `/coupons/admin/<id>/status/` | `IsAdminUser` | Activate or deactivate a coupon |
| `PATCH` | `/coupons/admin/<id>/delete/` | `IsAdminUser` | Soft-delete a coupon |
| `POST` | `/checkout/summary/` | Auth | Calculate cart subtotal, shipping, optional coupon discount, and total |
| `GET` | `/checkout/coupons/` | Auth | List eligible coupons for the current cart sorted by estimated savings |

### Orders, Payments, Returns & Invoices (`orders`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET`, `POST` | `/orders/` | Auth | List customer orders or place a new order (`COD`, `WALLET`, `RAZORPAY`) |
| `GET` | `/orders/<order_id>/` | Auth | Retrieve customer order details |
| `POST` | `/orders/<order_id>/cancel/` | Auth | Cancel an eligible order |
| `POST` | `/orders/<order_id>/items/<item_id>/cancel/` | Auth | Cancel an individual order item |
| `POST` | `/orders/<order_id>/items/<item_id>/return/` | Auth | Submit a return request (multipart image optional) |
| `GET` | `/orders/returns/` | Auth | List customer return requests |
| `POST` | `/orders/<order_id>/verify-payment/` | Auth | Verify Razorpay payment signature & captured status |
| `POST` | `/orders/<order_id>/retry-payment/` | Auth | Re-initialize Razorpay checkout for an unpaid active reservation |
| `POST` | `/orders/<order_id>/payment-failed/` | Auth | Sync confirmed Razorpay payment failure |
| `GET` | `/orders/<order_id>/invoice/` | Auth | Download PDF invoice (`INV-<order_number>.pdf`) |
| `GET` | `/orders/admin/` | `IsAdminUser` | Search/filter/sort all orders (`order_status`, `payment_status`) |
| `GET` | `/orders/admin/<order_id>/` | `IsAdminUser` | Retrieve full admin order details |
| `PATCH` | `/orders/admin/<order_id>/status/` | `IsAdminUser` | Advance order status or cancel |
| `GET` | `/orders/admin/returns/` | `IsAdminUser` | Search/filter/sort return requests (`status`) |
| `GET` | `/orders/admin/returns/<return_id>/` | `IsAdminUser` | Retrieve admin return request details |
| `PATCH` | `/orders/admin/returns/<return_id>/status/` | `IsAdminUser` | Approve or reject a `REQUESTED` return |
| `POST` | `/orders/admin/returns/<return_id>/complete/` | `IsAdminUser` | Complete an `APPROVED` return, restore stock, and credit wallet refund |

### Wallet & Admin Dashboard (`wallet`, `dashboard`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/wallet/` | Auth | Retrieve (or lazily provision) the authenticated user's wallet |
| `GET` | `/wallet/transactions/` | Auth | Paginated immutable wallet transaction history |
| `GET` | `/admin/dashboard/` | `IsAdminUser` | KPIs, 7-day sales overview (IST), low-stock alerts, recent orders |

---

## Getting Started

### Prerequisites

- **Python** 3.12+ (production runs Python 3.14.4)
- **PostgreSQL** (production runs PostgreSQL 18.7)
- **Redis** (required when `DEBUG=False`; optional locally since `DEBUG=True` uses `LocMemCache`)
- **Node.js** 20.19+ or 22.12+ and **npm**
- Cloudinary account credentials
- Brevo SMTP credentials (or Django console email backend for local development)
- Google OAuth Client ID
- Razorpay Test API keys

### Clone the Repository

```bash
git clone https://github.com/adnaaan10/VECTIS.git
cd VECTIS
```

### Backend Setup

1. Create and activate a virtual environment inside `backend/`:

   ```bash
   cd backend
   python -m venv .venv
   ```

   Windows (PowerShell):

   ```powershell
   .\.venv\Scripts\Activate.ps1
   ```

   macOS/Linux:

   ```bash
   source .venv/bin/activate
   ```

2. Install Python dependencies:

   ```bash
   pip install -r requirements.txt
   ```

3. Create `backend/.env` using the variable names documented in [Environment Variable Configuration](#environment-variable-configuration).

   > **Local Development Note:** `DEBUG` defaults to `False` in `backend/config/settings.py`. Set `DEBUG=True` in `backend/.env` for local HTTP development so Django uses `LocMemCache` instead of requiring `REDIS_URL` and relaxes HTTPS/secure-cookie flags.

4. Create a PostgreSQL database matching `DB_NAME`, then apply migrations:

   ```bash
   python manage.py migrate
   ```

5. Create an admin user:

   ```bash
   python manage.py createsuperuser
   ```

   The custom `UserManager` sets `role="ADMIN"`, `is_staff=True`, `is_superuser=True`, `is_active=True`, and `is_email_verified=True`, prompting for `email`, `first_name`, `last_name`, `phone`, and `password`.

6. Start the development server:

   ```bash
   python manage.py runserver
   ```

   The backend API runs at `http://127.0.0.1:8000/`.

   For production deployments, run `python manage.py collectstatic` to populate `backend/staticfiles/` for Nginx.

### Frontend Setup

1. Navigate to `frontend/` and install dependencies:

   ```bash
   cd frontend
   npm install
   ```

2. Create `frontend/.env` using the variable names documented in [Environment Variable Configuration](#environment-variable-configuration).

3. Start the Vite development server:

   ```bash
   npm run dev
   ```

   The frontend runs at `http://localhost:5173/`.

4. Production build and lint commands:

   ```bash
   npm run build
   npm run lint
   ```

---

## Environment Variable Configuration

> **Important:** Never commit `.env` files or expose secrets in source control. Frontend variables prefixed with `VITE_` are embedded in the client bundle and must never contain private keys or secrets.

### Backend (`backend/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `SECRET_KEY` | Yes | — | Django cryptographic secret key |
| `DEBUG` | No | `False` | Enable debug mode, `LocMemCache`, and relaxed local cookie/HTTPS flags |
| `ALLOWED_HOSTS` | No | `localhost,127.0.0.1` | Comma-separated allowed hostnames |
| `FRONTEND_URL` | Yes | — | Allowed origin for CORS, CSRF trusted origins, and password reset links |
| `JWT_SIGNING_KEY` | Yes | — | Signing key for Simple JWT `HS256` tokens |
| `DB_NAME` | Yes | — | PostgreSQL database name |
| `DB_USER` | Yes | — | PostgreSQL username |
| `DB_PASSWORD` | Yes | — | PostgreSQL password |
| `DB_HOST` | Yes | — | PostgreSQL host |
| `DB_PORT` | Yes | — | PostgreSQL port |
| `REDIS_URL` | When `DEBUG=False` | — | Redis connection URL for Django cache and DRF throttling |
| `GOOGLE_CLIENT_ID` | Yes | — | Google OAuth Client ID for ID token verification |
| `CLOUDINARY_CLOUD_NAME` | Yes | — | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Yes | — | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Yes | — | Cloudinary API secret |
| `RAZORPAY_KEY_ID` | Yes | — | Razorpay API Key ID (currently test mode) |
| `RAZORPAY_KEY_SECRET` | Yes | — | Razorpay API Key Secret (currently test mode) |
| `EMAIL_BACKEND` | No | `django.core.mail.backends.smtp.EmailBackend` | Django email backend class |
| `EMAIL_HOST` | No | `smtp-relay.brevo.com` | SMTP server host |
| `EMAIL_PORT` | No | `587` | SMTP server port |
| `EMAIL_USE_TLS` | No | `True` | Enable TLS for SMTP |
| `EMAIL_USE_SSL` | No | `False` | Enable SSL for SMTP |
| `EMAIL_HOST_USER` | Yes | — | SMTP username |
| `EMAIL_HOST_PASSWORD` | Yes | — | SMTP password |
| `DEFAULT_FROM_EMAIL` | Yes | — | Default sender email address |
| `DJANGO_LOG_LEVEL` | No | `INFO` | Root and Django console logger level |

### Frontend (`frontend/.env`)

| Variable | Required | Description |
|---|---|---|
| `VITE_API_BASE_URL` | Yes | Base URL of the backend API **without a trailing slash** (e.g., `http://127.0.0.1:8000/api/v1` locally, `https://api.adnan.live/api/v1` in production) |
| `VITE_GOOGLE_CLIENT_ID` | Yes | Google OAuth Client ID matching the backend configuration and authorized origins |

---

## Production Deployment Architecture

| Component | Production Setup |
|---|---|
| **Frontend** | Hosted on **Vercel** at `https://vectis.adnan.live` with SPA rewrites defined in `frontend/vercel.json` (`/(.*)` → `/index.html`). |
| **Backend Server** | **AWS EC2** running **Ubuntu 26.04.1 LTS** serving `https://api.adnan.live`. |
| **Web Server & Static Files** | **Nginx 1.28.3** reverse-proxying API traffic to Gunicorn and serving Django static files from `backend/staticfiles/` (`/static/`). |
| **Application Server** | **Gunicorn 27.0.1** running `config.wsgi:application` on **Python 3.14.4**. |
| **Database** | **PostgreSQL 18.7**. |
| **Cache & Throttling** | **Redis 8.0.5** configured via `REDIS_URL` when `DEBUG=False`. |
| **Media Storage** | **Cloudinary** (`secure=True`). |
| **HTTPS / SSL** | **Let's Encrypt / Certbot** TLS certificates with HSTS (`31536000` seconds) and SSL redirect enabled in Django when `DEBUG=False`. |
| **Django Admin** | Served at `/admin/` without Nginx-layer path/IP restriction. |
| **Scheduled Task** | Linux **cron** running `expire_razorpay_orders` every minute (see [Scheduled Tasks](#scheduled-tasks)). |

> **Note:** Production infrastructure configuration files (Nginx config, Gunicorn systemd unit, Certbot config, and crontab) are managed on the EC2 server and are not stored in this repository.

---

## Scheduled Tasks

### Expire Unpaid Razorpay Orders

The management command `expire_razorpay_orders` (`backend/orders/management/commands/expire_razorpay_orders.py`) handles unpaid Razorpay orders whose 10-minute `reservation_expires_at` window has elapsed:

- Identifies Razorpay orders in `PLACED`/`CONFIRMED` status with `PENDING`/`FAILED` payment status and `ACTIVE` stock reservations past `reservation_expires_at`.
- Locks each order and its payment attempts before cancelling, preventing paid orders from being incorrectly cancelled.
- Releases reserved stock back to `ProductVariant` and marks pending payment records as `FAILED`.

Run manually:

```bash
python manage.py expire_razorpay_orders
```

**Production Schedule:** Executed by `cron` every minute (`* * * * *`), writing output to `/var/log/vectis-expiry.log` with routine zero-expiry messages filtered out.

---

## Future Improvements

- **Automated Test Suite:** Backend `tests.py` files are currently empty placeholders and the frontend has no test runner configured; adding unit, integration, and end-to-end tests covering auth, stock reservation, coupons, Razorpay verification/expiry, returns, and wallet arithmetic would strengthen regression safety.
- **Unified Admin Permission Check:** Standardize admin view permissions between `IsAdminRole` (currently used in `users`) and DRF's `IsAdminUser` (currently used across `catalog`, `products`, `coupons`, `orders`, and `dashboard`).
- **CI/CD Automation:** Add automated build, lint, and test checks on pull requests.
