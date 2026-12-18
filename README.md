# Digital Agricultural Academy

A multi-page agricultural learning platform built with Next.js, TypeScript, Node.js server actions and PostgreSQL.

## Features

- Public course catalogue, course pages, academy information and training request form.
- Farm shop for academy products and approved instructor listings, with customer order requests managed by administrators. Online checkout is not yet enabled.
- Learner registration and sign-in using bcrypt-hashed passwords and opaque, database-backed sessions.
- Role-aware dashboards for learners, instructors, organisations and administrators.
- Trainer onboarding applications linked to learner accounts; administrator approval promotes the same account to instructor access.
- Administrator-only CMS for course and lesson authoring, publishing, user-role management and training-request triage.
- One sign-in page for every role. Administrator accounts are provisioned from server-side `ADMIN_EMAIL` / `ADMIN_PASSWORD` settings and the seed command; administrators cannot grant the admin role through the CMS.
- Audit records for administrator changes.
- Instructor directory, weekly availability, booking assignment, scheduled Zoom-link classes, course quizzes and assignments, resources, translated content, partner certificate workflow, manual payment review and email outbox.
- PostgreSQL schema and migrations managed with Prisma.

New self-service accounts always receive the learner role. Administrator accounts are bootstrapped explicitly through the seed command; administrators can assign account roles from the CMS.

## Run locally

Requirements: Node.js 20.9 or newer, npm, and Docker Compose (or an existing PostgreSQL 16 database).

1. Install packages:

   ```sh
   npm install
   ```

2. Create a local environment file and set a unique administrator password:

   ```sh
   cp .env.example .env
   ```

   Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`. The seed command requires a password with at least 12 characters.

3. Start PostgreSQL:

   ```sh
   docker compose up -d postgres
   ```

   The compose credentials are for local development only. Use managed PostgreSQL and secret-managed credentials in production.

4. Create the database schema and seed the administrator plus example courses:

   ```sh
   npm run db:migrate -- --name init
   npm run db:seed
   ```

5. Start the app:

   ```sh
   npm run dev
   ```

Open [http://localhost:3000](http://localhost:3000). Administrators use the same `/login` page as learners. After successful sign-in, an administrator is sent to `/admin`; their account is provisioned when the seed command runs with the server-side `.env` values.

## Production

Configure `DATABASE_URL` to your PostgreSQL database on Contabo and provide secrets through the hosting platform (do not commit `.env`). Restrict database access to the application host and use TLS when supported by your Contabo PostgreSQL setup. Run `npm run db:deploy` as a deployment migration step, then `npm run build` and `npm start`. Serve behind HTTPS. Configure the edge proxy/WAF to apply request throttling, especially to registration and sign-in. Back up PostgreSQL and review audit logs as part of operational monitoring.

Paid course checkout is intentionally not simulated: paid courses create a pending manual payment request. An administrator can record a verified payment in `/admin/payments`; course access is granted when marked successful. Course prices are stored in minor currency units (for UGX, 100 units per shilling). Course prices show an approximate USD equivalent from the free ExchangeRate-API feed, cached for one hour; if rates are unavailable, the page displays that explicitly. Course cover images currently use remote Unsplash URLs; replace them with approved, managed media storage before production content operations.

Zoom sessions use administrator-supplied Zoom meeting links; automated meeting creation requires Zoom API credentials and is not active. Transactional email is queued in the database; configure `RESEND_API_KEY` and `EMAIL_FROM` on the server to enable delivery. TCY issues certificates; the academy records partner-issued references and supports public record verification rather than issuing certificates itself.

The farm shop supports administrator-managed academy products, instructor product submissions that require administrator approval, and authenticated customer order requests. Orders are not paid online and are not confirmed until the academy follows up. KaCyberPay integration is deferred; no payment is collected by the shop.

## Main routes

- `/`, `/courses`, `/courses/[slug]`, `/shop`, `/shop/orders`, `/about`, `/training`
- `/register`, `/login`, `/dashboard`
- `/trainers/apply` (signed-in learner account required), `/instructor/shop` (approved instructor account required)
- `/admin`, `/admin/courses`, `/admin/users`, `/admin/trainers`, `/admin/training`, `/admin/shop`, `/admin/shop/orders` (administrator role required)

Learners who want to teach submit their experience, qualifications, expertise, languages and location from `/trainers/apply`. Their account stays a learner account while the application is pending. An administrator reviews the application in `/admin/trainers`; approval assigns instructor access to the same account, while a declined applicant can update and resubmit.
