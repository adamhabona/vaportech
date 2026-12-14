import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getClover } from "@/lib/clover";
import { getRepo } from "./index";
import { processCloverOrder } from "./orders";
import type { Member } from "./types";

/**
 * Keeps Rewards in step with the Clover register without a Clover app or
 * webhook: members become Clover customers, and paid orders with a customer
 * attached are pulled in when a member opens their page (and once a day by cron).
 */

const SYNC_KEY = "clover_sync_at";
const MIN_GAP_MS = 15_000;
const OVERLAP_MS = 10 * 60_000;
const FIRST_LOOKBACK_MS = 24 * 3600_000;

let memoryLast = 0;

function kv() {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  return url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}

async function readLast(): Promise<number> {
  const db = kv();
  if (!db) return memoryLast;
  const { data } = await db.from("rewards_kv").select("value").eq("key", SYNC_KEY).maybeSingle();
  return typeof data?.value === "number" ? data.value : 0;
}

async function writeLast(ms: number) {
  memoryLast = ms;
  const db = kv();
  if (db) await db.from("rewards_kv").upsert({ key: SYNC_KEY, value: ms, updated_at: new Date().toISOString() });
}

/** Makes sure the member exists as a customer in Clover so the cashier can find them by phone. */
export async function linkCloverCustomer(member: Member): Promise<string | null> {
  if (member.cloverCustomerId) return member.cloverCustomerId;
  const clover = getClover();
  if (clover.mode !== "live") return null;
  try {
    const id = await clover.ensureCustomer(member);
    if (!id) return null;
    const repo = getRepo();
    const other = await repo.getMemberByCloverCustomer(id);
    if (other && other.id !== member.id) return null;
    await repo.updateMember(member.id, { cloverCustomerId: id });
    return id;
  } catch (e) {
    console.error(`[clover] customer link failed for ${member.id}`, e);
    return null;
  }
}

/** Pulls recently paid Clover orders and awards points. Safe to call often. */
export async function syncCloverOrders({ force = false } = {}) {
  const clover = getClover();
  if (clover.mode !== "live") return { skipped: "mock" as const };
  const now = Date.now();
  const last = await readLast();
  if (!force && now - last < MIN_GAP_MS) return { skipped: "recent" as const };
  await writeLast(now);

  const since = last ? last - OVERLAP_MS : now - FIRST_LOOKBACK_MS;
  const orders = await clover.listRecentPaidOrders(since);
  let awarded = 0;
  for (const o of orders) {
    try {
      const res = await processCloverOrder(o.id);
      if (res.status === "awarded") awarded++;
    } catch (e) {
      console.error(`[clover] order ${o.id} failed`, e);
    }
  }
  return { checked: orders.length, awarded };
}

/** Run before showing a member their page: link to Clover and pick up today's purchase. Never throws. */
export async function refreshFromClover(memberId: string) {
  try {
    const member = await getRepo().getMember(memberId);
    if (!member) return;
    await Promise.race([
      (async () => {
        await linkCloverCustomer(member);
        await syncCloverOrders();
      })(),
      new Promise((r) => setTimeout(r, 6000)),
    ]);
  } catch (e) {
    console.error("[clover] refresh failed", e);
  }
}
