import { getMemberId } from "@/lib/auth";
import { fail, handle, json } from "@/lib/api";
import { refreshFromClover } from "@/lib/rewards/clover-sync";
import { rewards } from "@/lib/rewards/server";

export const POST = handle(async () => {
  const memberId = await getMemberId();
  if (!memberId) return fail("Sign in first.", 401);
  await refreshFromClover(memberId);
  const { prize, index, coupon } = await rewards().spin(memberId);
  return json({ prize, index, coupon });
});
