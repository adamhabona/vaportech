import { json } from "@/lib/api";
import { syncCloverOrders } from "@/lib/rewards/clover-sync";

/** Daily backstop (vercel.json): picks up purchases from members who never opened their page. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return json({ error: "unauthorized" }, 401);
  return json(await syncCloverOrders({ force: true }));
}
