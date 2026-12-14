import "server-only";
import { BUSINESS } from "@/lib/business";
import { qrPayload, siteUrl, type PassData } from "./shared";

/**
 * Apple Wallet + Google Wallet passes through WalletWallet
 * (https://www.walletwallet.dev/docs). WalletWallet signs the passes with its
 * own certificates, so we need no Apple developer account or Google issuer.
 *
 * Env: WALLETWALLET_API_KEY (ww_live_...). Without it the wallet button hides.
 *
 * Free plan: 1,000 passes a month, counting creates and updates that change
 * the pass. Custom colors and logos need Pro, so this uses the dark preset.
 */

const API = "https://api.walletwallet.dev/api/passes";

export const walletConfigured = () => Boolean(process.env.WALLETWALLET_API_KEY);

/** Hosted install page: shows Add to Apple Wallet or Save to Google Wallet per device. */
export const walletShareUrl = (serial: string) => `https://pass.walletwallet.dev/p/${encodeURIComponent(serial)}`;

function passBody(d: PassData) {
  return {
    logoText: "VaporTech Rewards",
    organizationName: BUSINESS.name,
    description: "VaporTech Rewards card",
    colorPreset: "dark",
    barcodeValue: qrPayload(d.qrToken),
    barcodeFormat: "QR",
    barcodeAltText: d.referralCode,
    headerFields: [{ label: "POINTS", value: String(d.points), changeMessage: "You now have %@ points" }],
    primaryFields: [{ label: "TIER", value: d.tierName, changeMessage: "You reached %@ tier" }],
    secondaryFields: [
      { label: "MEMBER", value: d.name },
      { label: "STREAK", value: `${d.streakWeeks} wk` },
      { label: "REWARDS READY", value: String(d.couponCount), changeMessage: "You have %@ rewards ready" },
    ],
    backFields: [
      { label: "Next tier", value: d.nextTierLine },
      { label: "Your invite code", value: d.referralCode },
      {
        label: "Invite friends",
        value: `${siteUrl()}/r/${d.referralCode}\nWhen a friend joins with your link and makes their first $20+ purchase, you get 250 points and they get 100.`,
      },
      { label: "Your rewards", value: `${siteUrl()}/rewards/me` },
      { label: "Store", value: `${BUSINESS.streetAddress}, ${BUSINESS.city}, ${BUSINESS.region} ${BUSINESS.postalCode}\n${BUSINESS.telephone}` },
      { label: "Terms", value: `21+ only. Rewards are discounts on purchases or VaporTech merch and have no cash value. Full rules: ${siteUrl()}/rewards/rules` },
    ],
    locations: [
      {
        latitude: BUSINESS.geo.lat,
        longitude: BUSINESS.geo.lng,
        relevantText: "You're at VaporTech. Show this at the counter to check in and spin.",
      },
    ],
  };
}

async function call(method: "POST" | "PUT", url: string, d: PassData) {
  const key = process.env.WALLETWALLET_API_KEY;
  if (!key) throw new Error("WALLETWALLET_API_KEY is not set");
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(passBody(d)),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as { serialNumber?: string; error?: string; message?: string };
  if (!res.ok) throw new Error(`walletwallet ${method} ${res.status}: ${json.error ?? json.message ?? ""}`);
  return json;
}

/** Creates the member's pass. Returns its serial, which is the update handle. */
export async function createWalletPass(d: PassData): Promise<string> {
  const json = await call("POST", API, d);
  if (!json.serialNumber) throw new Error("walletwallet: no serialNumber in response");
  return json.serialNumber;
}

/** Pushes fresh points/tier to every phone holding the pass. Unchanged bodies are free. */
export async function updateWalletPass(serial: string, d: PassData) {
  if (!walletConfigured()) return;
  await call("PUT", `${API}/${encodeURIComponent(serial)}`, d);
}
