export const SITE_NAME = "BillCheck";
export const SITE_DESCRIPTION =
  "Free, private bill checker for phone, internet and TV bills. Compare this month with last month to see every new charge, price increase and ended promo, then get a call script to have them removed. Your details are redacted on your device.";
export const REPO_URL = "https://github.com/muzz56/billcheck";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");
