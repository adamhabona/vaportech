import "server-only";
import { after } from "next/server";
import { toPassData } from "@/lib/wallet/shared";
import { updateWalletPass } from "@/lib/wallet/walletwallet";
import { getRepo } from "./index";
import { createRewardsService, type RewardsService } from "./service";
import type { Member } from "./types";

let svc: RewardsService | null = null;

async function refreshWallets(member: Member) {
  const summary = await rewards().summary(member.id);
  const serial = summary?.member.walletSerial;
  if (!summary || !serial) return;
  try {
    await updateWalletPass(serial, toPassData(summary));
  } catch (e) {
    console.warn("[wallet] update failed", e);
  }
}

/** App-wide rewards service. Wallet refreshes run after the response is sent. */
export function rewards(): RewardsService {
  if (svc) return svc;
  svc = createRewardsService({
    repo: getRepo(),
    notify: (member) => {
      try {
        after(() => refreshWallets(member));
      } catch {
        // Outside a request scope (scripts): run inline.
        void refreshWallets(member);
      }
    },
  });
  return svc;
}
