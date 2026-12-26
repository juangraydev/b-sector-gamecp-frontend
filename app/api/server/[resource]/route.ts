import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { apiFetch, auditHeaders } from "@/lib/api";

const paths: Record<string, string> = {
  "banned-users": "/server/banned-users",
  status: "/server/status",
  wealth: "/server/wealth",
  leaderboard: "/server/leaderboard",
};
const headers = { "Cache-Control": "no-store" };

export async function GET(_request: Request, { params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  if (!Object.hasOwn(paths, resource)) {
    return NextResponse.json({ detail: "Not found." }, { status: 404, headers });
  }
  const token = (await cookies()).get("bsector_session")?.value;
  if (!token) return NextResponse.json({ detail: "Authentication required." }, { status: 401, headers });
  const session = await apiFetch("/access/me", { headers: { Authorization: `Bearer ${token}` } });
  if (session.status === 401) return NextResponse.json({ detail: "Authentication required." }, { status: 401, headers: { ...headers, ...auditHeaders(session) } });
  if (session.status !== 200) return NextResponse.json({ detail: "Unable to verify your session." }, { status: 503, headers: { ...headers, ...auditHeaders(session) } });

  const result = await apiFetch(paths[resource], { headers: { Authorization: `Bearer ${token}` } });
  const resultHeaders = { ...headers, ...auditHeaders(session), ...auditHeaders(result) };
  if (result.status === 401) return NextResponse.json({ detail: "Authentication required." }, { status: 401, headers: resultHeaders });
  if (result.status === 403) return NextResponse.json({ detail: "You do not have access to this page." }, { status: 403, headers: resultHeaders });
  if (result.status !== 200) return NextResponse.json({ detail: "Server data is unavailable." }, { status: 503, headers: resultHeaders });
  return NextResponse.json(result.data, { headers: resultHeaders });
}
