import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { apiFetch, auditHeaders, originError, sameOrigin } from "@/lib/api";

const allowed: Record<string, readonly string[]> = {
  "visit": ["POST"],
  "gamecp-logs": ["GET"],
  "gm-accounts": ["GET", "POST", "PATCH", "DELETE"],
  "give-item": ["GET", "POST"],
  "give-mass-item": ["GET", "POST"],
  "edit-inventory": ["GET", "PUT"],
  "smart-transfer": ["GET", "POST"],
  "give-values/cash-coin": ["GET", "POST"],
  "give-values/gold-point": ["GET", "POST"],
  "give-values/premium-service": ["GET", "POST"],
  "give-values/mass-cash-coin": ["GET", "POST"],
  "give-values/mass-gold-point": ["GET", "POST"],
  "give-values/mass-premium-service": ["GET", "POST"],
};

async function forward(request: Request, path: string[]) {
  const route = path.join("/");
  if (!Object.hasOwn(allowed, route) || !allowed[route].includes(request.method)) {
    return NextResponse.json({ detail: "Not found." }, { status: 404 });
  }
  if (request.method !== "GET" && !sameOrigin(request)) return originError();
  const token = (await cookies()).get("bsector_session")?.value;
  if (!token) return NextResponse.json({ detail: "Authentication required." }, { status: 401 });
  let body: string | undefined;
  if (request.method !== "GET") {
    try {
      body = JSON.stringify(await request.json());
    } catch {
      return NextResponse.json({ detail: "Invalid request." }, { status: 400 });
    }
  }
  const query = new URL(request.url).search;
  const result = await apiFetch(`/admin/${route}${query}`, {
    method: request.method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body,
  });
  return NextResponse.json(result.data, {
    status: result.status,
    headers: { "Cache-Control": "no-store", ...auditHeaders(result) },
  });
}

type RouteContext = { params: Promise<{ path: string[] }> };
export async function GET(request: Request, { params }: RouteContext) { return forward(request, (await params).path); }
export async function POST(request: Request, { params }: RouteContext) { return forward(request, (await params).path); }
export async function PUT(request: Request, { params }: RouteContext) { return forward(request, (await params).path); }
export async function PATCH(request: Request, { params }: RouteContext) { return forward(request, (await params).path); }
export async function DELETE(request: Request, { params }: RouteContext) { return forward(request, (await params).path); }
