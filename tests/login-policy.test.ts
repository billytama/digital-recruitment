import { describe, expect, it } from "vitest";
import { decideLogin } from "@/lib/login-policy";
import type { PlatformUser } from "@/lib/types";

const row = (p: Partial<PlatformUser>): PlatformUser => ({
  id: "p1", email: "x@gmail.com", full_name: "X", nik_hash: null, nik_last4: null, auth_user_id: null,
  is_platform_admin: false, status: "invited", invited_at: "", activated_at: null, last_login_at: null, deactivated_at: null, ...p,
});

describe("decideLogin", () => {
  it("lets an invited email in, from any domain", () => {
    expect(decideLogin({ email: "X@gmail.com", authUserId: "a1", row: row({}), bootstrapAdmins: [] }).kind).toBe("allow");
  });
  it("turns an email that was never invited into an access request", () => {
    expect(decideLogin({ email: "y@simgroup.co.id", authUserId: "a1", row: null, bootstrapAdmins: [] })).toEqual({ kind: "request" });
  });
  it("keeps a pending request out until approved", () => {
    expect(decideLogin({ email: "x@gmail.com", authUserId: "a1", row: row({ status: "pending", auth_user_id: "a1" }), bootstrapAdmins: [] })).toEqual({ kind: "deny", reason: "pending" });
  });
  it("lets a bootstrap admin create the first account", () => {
    expect(decideLogin({ email: "Boss@x.com", authUserId: "a1", row: null, bootstrapAdmins: ["boss@x.com"] }).kind).toBe("bootstrap");
  });
  it("denies deactivated users", () => {
    expect(decideLogin({ email: "x@gmail.com", authUserId: "a1", row: row({ status: "inactive" }), bootstrapAdmins: [] })).toEqual({ kind: "deny", reason: "inactive" });
  });
  it("denies when the invite is claimed by another auth account", () => {
    expect(decideLogin({ email: "x@gmail.com", authUserId: "a2", row: row({ auth_user_id: "a1", status: "active" }), bootstrapAdmins: [] })).toEqual({ kind: "deny", reason: "other_account" });
  });
});
