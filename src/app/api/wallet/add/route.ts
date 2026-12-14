import { NextResponse } from "next/server";
import { getMemberId } from "@/lib/auth";
import { fail } from "@/lib/api";
import { getRepo } from "@/lib/rewards";
import { rewards } from "@/lib/rewards/server";
import { toPassData } from "@/lib/wallet/shared";
import { createWalletPass, walletConfigured, walletShareUrl } from "@/lib/wallet/walletwallet";

/**
 * Sends the member to their WalletWallet install page, creating the pass on
 * first use. The page shows Add to Apple Wallet on iPhone and Save to Google
 * Wallet on Android.
 */
export async function GET() {
  if (!walletConfigured()) return fail("Wallet cards aren't set up yet. Show the QR on your rewards page instead.", 503);
  const memberId = await getMemberId();
  if (!memberId) return fail("Sign in first.", 401);
  const summary = await rewards().summary(memberId);
  if (!summary) return fail("Member not found.", 404);

  let serial = summary.member.walletSerial;
  if (!serial) {
    try {
      serial = await createWalletPass(toPassData(summary));
    } catch (e) {
      console.error("[wallet] create failed", e);
      return fail("We couldn't make your wallet card right now. Try again in a minute.", 502);
    }
    await getRepo().updateMember(memberId, { walletSerial: serial });
  }
  return NextResponse.redirect(walletShareUrl(serial));
}
