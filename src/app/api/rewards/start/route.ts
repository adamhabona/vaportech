import { setMemberSession, setVerifiedPhone } from "@/lib/auth";
import { body, clientIp, fail, handle, json, limited } from "@/lib/api";
import { getRepo } from "@/lib/rewards";
import { normalizePhone } from "@/lib/rewards/engine";

/**
 * Sign in or start joining with a phone number alone. There is no SMS code:
 * points can only be spent at the counter, and staff check the member's ID
 * against their name before any reward is redeemed or applied.
 */
export const POST = handle(async (req: Request) => {
  if (limited(`start-ip:${clientIp(req)}`, 20, 60 * 60 * 1000)) return fail("Too many tries. Try again later.", 429);
  const { phone: raw } = await body<{ phone: string }>(req);
  const phone = normalizePhone(raw ?? "");
  if (!phone) return fail("Enter a valid US mobile number.");

  const member = await getRepo().getMemberByPhone(phone);
  if (member) {
    await setMemberSession(member.id);
    return json({ status: "member" });
  }
  await setVerifiedPhone(phone);
  return json({ status: "new" });
});
