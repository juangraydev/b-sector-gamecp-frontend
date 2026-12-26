import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { apiFetch, auditHeaders, originError, sameOrigin } from "@/lib/api";

const headers = { "Cache-Control": "no-store" };
const allowed: Record<string, readonly string[]> = {
  me: ["GET"], management: ["GET", "PUT"], admins: ["POST", "PUT", "DELETE"],
};

async function forward(request: Request, resource: string) {
  if (!Object.hasOwn(allowed, resource) || !allowed[resource].includes(request.method)) {
    return NextResponse.json({ detail: "Not found." }, { status: 404, headers });
  }
  if (request.method !== "GET" && !sameOrigin(request)) return originError();
  const token = (await cookies()).get("bsector_session")?.value;
  if (!token) return NextResponse.json({ detail: "Authentication required." }, { status: 401, headers });
  let body: string | undefined;
  if (request.method !== "GET") {
    try {
      body = JSON.stringify(await request.json());
    } catch {
      return NextResponse.json({ detail: "Invalid request." }, { status: 400, headers });
    }
  }
  const result = await apiFetch(`/access/${resource}`, {
    method: request.method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body,
  });
  return NextResponse.json(result.data, { status: result.status, headers: { ...headers, ...auditHeaders(result) } });
}

type RouteContext = { params: Promise<{ resource: string }> };
export async function GET(request: Request, { params }: RouteContext) { return forward(request, (await params).resource); }
export async function PUT(request: Request, { params }: RouteContext) { return forward(request, (await params).resource); }
export async function POST(request: Request, { params }: RouteContext) { return forward(request, (await params).resource); }
export async function DELETE(request: Request, { params }: RouteContext) { return forward(request, (await params).resource); }
