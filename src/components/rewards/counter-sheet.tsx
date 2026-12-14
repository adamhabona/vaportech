"use client";

import { IdCard, RefreshCw, X } from "lucide-react";
import { useCallback, useState } from "react";
import type { HubData } from "./member-hub";

type Coupon = HubData["coupons"][number];
type Member = HubData["member"];

interface OpenOrder {
  id: string;
  title: string;
  subtotalCents: number;
  itemCount: number;
}

const money = (c: number) => `$${(c / 100).toFixed(2)}`;

function age(dob: string) {
  const [y, m, d] = dob.split("-").map(Number);
  const now = new Date();
  let a = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) a--;
  return a;
}

function bornLabel(dob: string) {
  const [y, m, d] = dob.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
}

/**
 * Full-screen sheet the customer hands to the cashier: ID check first, then
 * the discount goes onto their open Clover sale (or merch is handed over).
 */
export function CounterSheet({ coupon, member, onClose }: { coupon: Coupon; member: Member; onClose: (changed: boolean) => void }) {
  const needsOrder = coupon.kind === "amount_off";
  const [step, setStep] = useState<"id" | "apply" | "done">("id");
  const [orders, setOrders] = useState<OpenOrder[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setOrders(null);
    const res = await fetch("/api/rewards/counter");
    const json = await res.json();
    if (!res.ok) setError(json.error ?? "Couldn't reach the register.");
    else setOrders(json.orders);
  }, []);


  async function use(orderId: string | null) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/rewards/counter", {
      method: "POST",
      body: JSON.stringify({ couponId: coupon.id, orderId, idChecked: true }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) setError(json.error ?? "That didn't work.");
    else setStep("done");
  }

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950 overflow-auto">
      <div className="max-w-md mx-auto px-6 py-8 min-h-full flex flex-col">
        <div className="flex items-center justify-between">
          <div className="text-white/40 text-xs uppercase tracking-widest">For the cashier</div>
          <button onClick={() => onClose(step === "done")} className="text-white/60" aria-label="Close">
            <X size={22} />
          </button>
        </div>

        <div className="mt-6 rounded-3xl border border-white/15 p-5">
          <div className="text-white/50 text-sm">Reward</div>
          <div className="font-serif-display text-3xl mt-1">{coupon.name}</div>
          <div className="text-white/40 text-xs mt-1 font-mono tracking-widest">{coupon.code}</div>
        </div>

        {step === "id" ? (
          <div className="mt-6 flex-1 flex flex-col">
            <div className="rounded-3xl bg-sky-400/10 border border-sky-300/30 p-5">
              <div className="flex items-center gap-2 text-sky-200 font-semibold">
                <IdCard size={18} /> Check their ID
              </div>
              <div className="mt-4 text-2xl text-white">
                {member.firstName} {member.lastName}
              </div>
              <div className="text-white/70 mt-1">
                Born {bornLabel(member.dob)} · {age(member.dob)} years old
              </div>
              <p className="text-white/50 text-sm mt-4">Name and birthday on the ID must match, and they must be 21 or older.</p>
            </div>
            <button
              onClick={() => {
                setStep("apply");
                if (needsOrder) void load();
              }}
              className="mt-6 rounded-full bg-white text-black py-4 text-lg font-semibold">
              ID matches
            </button>
            <button onClick={() => onClose(false)} className="mt-3 text-white/50 text-sm py-2">
              ID doesn&apos;t match, cancel
            </button>
          </div>
        ) : null}

        {step === "apply" && needsOrder ? (
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <div className="text-white font-semibold">Pick the sale</div>
              <button onClick={load} className="text-white/60 text-sm inline-flex items-center gap-1.5">
                <RefreshCw size={14} /> Refresh
              </button>
            </div>
            {coupon.minSpendCents ? <p className="text-white/50 text-sm mt-1">Needs {money(coupon.minSpendCents)} or more before tax.</p> : null}
            {orders === null && !error ? <p className="text-white/50 mt-4">Checking the register…</p> : null}
            {orders && orders.length === 0 ? (
              <p className="text-white/70 mt-4 text-sm leading-relaxed">
                No open sale under {member.firstName}&apos;s name. On the Clover, add {member.firstName} as the customer on this sale (scan the barcode on their
                page or search their phone number), then tap Refresh.
              </p>
            ) : null}
            <ul className="mt-4 space-y-3">
              {orders?.map((o) => (
                <li key={o.id}>
                  <button
                    disabled={busy}
                    onClick={() => use(o.id)}
                    className="w-full text-left rounded-2xl border border-white/15 hover:border-white/40 p-4 disabled:opacity-50"
                  >
                    <div className="flex justify-between gap-3">
                      <span className="text-white truncate">{o.title}</span>
                      <span className="text-white tabular-nums">{money(o.subtotalCents)}</span>
                    </div>
                    <div className="text-white/40 text-xs mt-1">
                      {o.itemCount} item{o.itemCount === 1 ? "" : "s"} · tap to apply
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {step === "apply" && !needsOrder ? (
          <div className="mt-6">
            <p className="text-white/70">Hand over the {coupon.name.replace(/^Free /i, "")}, then tap below.</p>
            <button disabled={busy} onClick={() => use(null)} className="mt-6 w-full rounded-full bg-white text-black py-4 text-lg font-semibold disabled:opacity-50">
              {busy ? "Saving…" : "Handed over"}
            </button>
          </div>
        ) : null}

        {step === "done" ? (
          <div className="mt-10 text-center">
            <div className="font-serif-display text-5xl">Done</div>
            <p className="text-white/70 mt-3">{needsOrder ? "The discount is on the sale. Finish checkout on the Clover." : "Reward marked as used."}</p>
            <button onClick={() => onClose(true)} className="mt-8 rounded-full bg-white text-black px-8 py-3 font-semibold">
              Back to my rewards
            </button>
          </div>
        ) : null}

        {error ? <p className="mt-4 text-rose-300 text-sm">{error}</p> : null}
      </div>
    </div>
  );
}
