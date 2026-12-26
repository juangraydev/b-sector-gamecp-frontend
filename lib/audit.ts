export async function auditedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init);
  if (response.headers.has("X-GameCP-Audit-Warning")) {
    window.dispatchEvent(new Event("gamecp-audit-warning"));
  }
  return response;
}
