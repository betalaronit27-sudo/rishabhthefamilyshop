import { google } from "googleapis";

const INDEXING_SCOPE = "https://www.googleapis.com/auth/indexing";

function siteUrl() {
  const rawUrl =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL;

  if (!rawUrl) {
    throw new Error("Set NEXT_PUBLIC_SITE_URL or SITE_URL to your production domain.");
  }

  return (rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`).replace(/\/$/, "");
}

function normalizeUrl(input) {
  if (!input) {
    throw new Error("Pass a URL or path, for example: npm run indexing:publish -- /products/prod_123");
  }

  if (input.startsWith("http://") || input.startsWith("https://")) {
    return input;
  }

  return `${siteUrl()}${input.startsWith("/") ? input : `/${input}`}`;
}

function credentials() {
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON) {
    return JSON.parse(process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON);
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return undefined;
  }

  throw new Error(
    "Set GOOGLE_APPLICATION_CREDENTIALS_JSON or GOOGLE_APPLICATION_CREDENTIALS for a Google service account."
  );
}

async function main() {
  const url = normalizeUrl(process.argv[2]);
  const type = process.argv[3] || "URL_UPDATED";
  const auth = new google.auth.GoogleAuth({
    credentials: credentials(),
    scopes: [INDEXING_SCOPE],
  });
  const indexing = google.indexing({ version: "v3", auth });

  const response = await indexing.urlNotifications.publish({
    requestBody: {
      url,
      type,
    },
  });

  console.log(JSON.stringify(response.data, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});

