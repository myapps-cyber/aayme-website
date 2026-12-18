# AAYME Website

A Next.js website for everyone who uses AAYME. It talks to the same API and accounts as the mobile app. Sign in with phone and password; you are taken to the area for your role.

## Run
```
cp .env.example .env.local     # set NEXT_PUBLIC_API_URL
npm install
npm run dev                    # http://localhost:3200
npm run build && npm start     # production
```

## One setting on the API
The browser calls the API directly, so the API must allow this site's address. On the API host set
`CORS_ORIGIN` to the site address (comma-separate several), and add `http://localhost:3200` while developing.

## Areas
| Role | Pages |
|---|---|
| Customer | `/register` (or a store's link `/register?store=CODE`), `/market` (offers, banners, categories, nearby stores, search), `/market/category`, `/market/store`, `/market/basket` (checkout), `/market/orders`, `/market/notifications`, `/market/account` (with account deletion) |
| Retailer's online store | `/store` (today, wishes due, customer invite link), `/store/orders`, `/store/products` (with photos), `/store/offers`, `/store/ads`, `/store/customers` (birthdays, anniversaries), `/store/settings` |
| Retailer | `/shop` (Amazon-style: filters by department, brand, price and discount, sort, product cards, product page with buy box, cart, GST or plain bill, checkout), `/orders`, `/orders/detail?id=` |
| Distributor | `/dist` dashboard, `/dist/orders` (+ detail: accept, accept less, dispatch, deliver, assign person and delivery date, invoice), `/dist/catalog` (search, filters, bulk actions), `/dist/catalog/form` (add and edit: GST-inclusive rate, barcode fetch, category, sub-category, brand, quantity prices, stock), `/dist/import` (bulk CSV upload with error report), `/dist/retailers` (list, invite, bulk move between team members), `/dist/retailers/new` (add a retailer with categories and sub-categories), `/dist/team` (add sales or delivery person) |
| Distributor's team | `/dist`, orders, products (read-only), their retailers |
| Admin | `/admin` (distributors, move to another company employee, in bulk too), `/admin/staff`, `/admin/taxonomy` (categories with sub-categories, brands, approvals), `/admin/banners` (company banners, paid plans, approvals) |

Prices are GST-inclusive for retailers; the invoice shows the split. Admin pages need the admin's two-factor sign-in the same way the app does.

Everyone: `/forgot` (password reset), `/about`, `/contact`, `/terms`; `/privacy` and `/account-deletion` redirect to the API's pages.

## Before going live
1. Host the site and set `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPPORT_EMAIL` / `_PHONE`, `NEXT_PUBLIC_COMPANY_NAME` (see `.env.example`), and `NEXT_PUBLIC_PLAY_URL` once the app is published. These are read at build time.
2. On the API: set `CORS_ORIGIN` to the site's address, `COMPANY_NAME` and `SUPPORT_EMAIL` (used by the privacy page), and `TEST_OTP=off`.
3. Have the terms (`app/terms/page.tsx`) and the privacy policy checked by a legal adviser.

## Not on the website yet
Counter billing (POS), day book, store reports, printed store QR, copying products from the distributor, the Business Network (sub retailers, coins, promotions), collections and payments, field logs with photos, beat plans, reports, chat, returns, company staff screens, XLSX and ZIP upload. Use the app for those.
