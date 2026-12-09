import { describe, expect, it } from "vitest";
import { parseCsv, toOrsRows } from "@/lib/csv";

describe("csv", () => {
  it("handles quotes, semicolons and CRLF", () => {
    expect(parseCsv('a;b\r\n"x;1";"say ""hi"""\r\n')).toEqual([["a", "b"], ["x;1", 'say "hi"']]);
  });
  it("maps ORS rows and reports problems", () => {
    const { rows, errors } = toOrsRows(parseCsv("ors_user_id,username,full_name,email,active\nUSR-1,hendra.w,Hendra,HENDRA@X.CO,1\nUSR-1,dup,Dup,,\n,a,b,,\nUSR-2,b,B,,nonaktif"));
    expect(rows.map((r) => r.ors_user_id)).toEqual(["USR-1", "USR-2"]);
    expect(rows[0]!.email).toBe("hendra@x.co");
    expect(rows[1]!.active).toBe(false);
    expect(errors).toHaveLength(2);
  });
  it("requires the key columns", () => {
    expect(toOrsRows(parseCsv("id,name\n1,a")).errors[0]).toMatch(/wajib/);
  });
});
