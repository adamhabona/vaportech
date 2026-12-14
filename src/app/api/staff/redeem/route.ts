import { body, fail, handle, json } from "@/lib/api";
import { rewards } from "@/lib/rewards/server";
import { requireStaff, staffView } from "@/lib/staff/guard";

export const POST = handle(async (req: Request) => {
  const denied = await requireStaff();
  if (denied) return denied;
  const { memberId, rewardId, idChecked } = await body<{ memberId: string; rewardId: string; idChecked: boolean }>(req);
  if (idChecked !== true) return fail("Check their ID before redeeming.", 400, "id_check_required");
  const coupon = await rewards().redeem(String(memberId), String(rewardId));
  return json({ coupon, member: await staffView(String(memberId)) });
});
