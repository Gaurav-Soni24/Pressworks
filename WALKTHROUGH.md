# Pressworks — User Walkthrough Guide

Welcome to **Pressworks**, an online web-to-print store for custom **labels & stickers, race & event numbers, MTB boards, stamps, trophies, and laser-cut products**.

This guide walks through how **Customers** and **Admins** use the platform step by step.

---

## Demo Accounts (For Quick Testing)

| Role | Email | Password |
|---|---|---|
| **Customer** | `demo@pressworks.dev` | `Demo@12345` |
| **Admin** | `admin@pressworks.dev` | `Admin@12345` |

You can also create a brand-new customer account anytime from **Register**.

---

## Part 1: Customer Walkthrough

### 1. Browse & Configure a Product
1. Start on the **Home** page or open **Shop** to browse the six product divisions (Labels & Stickers, Race & Event Numbers, MTB Boards, Stamps, Trophies, Laser-Cut).
2. Click any product to open its **Product Page**.
3. Choose your **dimensions (mm)**, **material / finish**, and **quantity**.
   - Pricing updates live (VAT-inclusive, with automatic volume discounts for larger runs).
4. Click **Design & Order** (or **Open Designer**) to customize your print.

### 2. Design Online, Upload Artwork, or Merge a CSV
*(You can try the Designer as a guest first; you'll only be asked to sign in when saving or placing an order.)*
1. **Design inside the print area:** Add or edit text and elements directly on the canvas with millimetre rulers.
2. **Upload your own artwork:** Upload print files or logos (`PDF`, `SVG`, `AI`, or `PNG`).
3. **Personalised / numbered runs (CSV Merge):** For products like race numbers or batch labels, upload a `.csv` sheet to automatically generate numbered/personalised variations.
4. Click **Save Design** to keep it in your account for later, or **Place Order** to move to checkout.

### 3. Checkout & Payment
1. On the **Checkout** page, review your product configuration, quantity, and total price.
2. Click **Pay Now**:
   - If **Stripe** is enabled, you are taken to Stripe Checkout (in Test Mode, use card `4242 4242 4242 4242` with any future expiry and CVC).
   - If the **Demo Gateway** is active, click **Complete Demo Payment** on the test payment screen.
3. After payment succeeds, your order is confirmed and an **initial proof** is automatically prepared for your review.

### 4. Review & Approve Your Proof
1. Go to **Account → Orders** and open your order.
2. Open the **Proof** section to preview the proof image/file.
3. Choose one of two actions:
   - **Approve Proof:** Sends your job straight into production and generates print-ready files.
   - **Request Changes:** Enter notes on what needs to be adjusted, then use **Revise Artwork** to upload or update your design for a new proof version.

### 5. Track Order, Download Invoice & Reorder
- **Track progress:** Your order page shows its current stage (`QUOTE → ORDER → ARTWORK → PROOF → PRODUCTION → COMPLETED`).
- **Invoice:** Download your order invoice directly from the order detail page.
- **1-Click Reorder:** On any past order, click **Reorder** to place a repeat order using the same approved artwork—no re-design or re-proofing needed.

---

## Part 2: Admin Walkthrough (Production Console)

Sign in with the **Admin** account and open the **Admin** section from the navigation bar.

### 1. Monitor Jobs & Reports (`/admin`)
- View active job counts across pipeline stages and date-range summary reports.
- Export accounting data anytime using **Export Xero CSV**.

### 2. Manage Orders & Print Files (`/admin/jobs` & `/admin/archive`)
1. Open **Jobs** to see all active orders (use filters or search to find a specific job), or **Archive** for completed jobs.
2. Click a job to open **Job Detail**:
   - **Advance Stage:** Move the job through `QUOTE → ORDER → ARTWORK → PROOF → PRODUCTION → COMPLETED`.
   - **Issue Proof:** Upload or issue a new proof version for the customer to review.
   - **Print Files:** Download the server-generated print-ready files (`PDF`/`PNG`/`ZIP`), or click **Regenerate Files** if needed.
   - **Xero Preview:** Inspect the accounting payload for that order.

### 3. Manage Catalogue, Templates, Gallery & Users
- **Products (`/admin/products`):** Create, edit, or archive products, update pricing/materials/divisions, and open the **Template Editor** to customize editable design templates for any product.
- **Gallery (`/admin/gallery`):** Publish or manage completed work shown on the public Gallery page.
- **Users (`/admin/users`):** View customer and admin accounts and update user details/roles.
