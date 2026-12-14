import { getMemberId } from "@/lib/auth";
import { body, fail, handle, json } from "@/lib/api";
import { getClover } from "@/lib/clover";
import { getRepo } from "@/lib/rewards";
import { linkCloverCustomer } from "@/lib/rewards/clover-sync";
import { applyCoupon } from "@/lib/rewards/orders";
import { rewards } from "@/lib/rewards/server";

/**
 * Counter flow without a staff device: the customer hands their phone to the
 * cashier, who checks ID and picks the open Clover order (the one with this
 * member added as the customer) to put the discount on.
 */

async function openOrders(memberId: string) {
  const member = await getRepo().getMember(memberId);
  if (!member) return null;
  const customerId = await linkCloverCustomer(member);
  return getClover().listOpenOrdersForCustomer(customerId);
}

export const GET = handle(async () => {
  const memberId = await getMemberId();
  if (!memberId) return fail("Sign in first.", 401);
  const orders = await openOrders(memberId);
  if (!orders) return fail("Member not found.", 404);
  return json({ orders });
});

export const POST = handle(async (req: Request) => {
  const memberId = await getMemberId();
  if (!memberId) return fail("Sign in first.", 401);
  const { couponId, orderId, idChecked } = await body<{ couponId: string; orderId: string | null; idChecked: boolean }>(req);
  if (idChecked !== true) return fail("The cashier needs to check your ID first.", 400, "id_check_required");

  if (orderId) {
    const orders = (await openOrders(memberId)) ?? [];
    if (!orders.some((o) => o.id === orderId)) {
      return fail("That sale isn't open under your name on the register anymore. Tap refresh.", 409, "order_not_open");
    }
  }
  const coupon = await applyCoupon(memberId, String(couponId), orderId ? String(orderId) : null);
  const member = await getRepo().getMember(memberId);
  if (member && !member.idVerifiedAt) await rewards().markIdVerified(memberId);
  return json({ coupon });
});
