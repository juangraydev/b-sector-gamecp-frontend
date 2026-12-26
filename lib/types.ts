export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getDetail(value: unknown): string | undefined {
  return isRecord(value) && typeof value.detail === "string" ? value.detail : undefined;
}

export function isLoginResponse(value: unknown): value is { token: string; expires_in: number } {
  return isRecord(value) && typeof value.token === "string" && value.token.length > 0
    && typeof value.expires_in === "number" && Number.isFinite(value.expires_in) && value.expires_in > 0;
}

export function isChallengeResponse(value: unknown): value is { challenge: string; expires_in: number } {
  return isRecord(value) && typeof value.challenge === "string" && value.challenge.length > 0
    && typeof value.expires_in === "number" && Number.isFinite(value.expires_in) && value.expires_in > 0;
}

export type TwoFactorSetup = { setup_required: false } | { setup_required: true; secret: string; qr_code: string };

export function isTwoFactorSetup(value: unknown): value is TwoFactorSetup {
  if (!isRecord(value)) return false;
  if (value.setup_required === false) return true;
  return value.setup_required === true && typeof value.secret === "string" && /^[A-Z2-7]+$/.test(value.secret)
    && typeof value.qr_code === "string" && value.qr_code.startsWith("data:image/svg+xml;base64,");
}

export type DashboardData = {
  account: {
    username: string;
    email: string | null;
    createtime: string | null;
    lastlogintime: string | null;
  };
  billing: { cash: number | string | null; premium_end: string | null } | null;
  overview: {
    players_online: number;
    registered_accounts: number;
    active_characters: number;
  };
  characters: Array<{
    serial: number;
    name: string;
    level: number;
    race: number;
    class_code: string;
    class_name: string | null;
    guild_name: string | null;
    total_play_minutes: number | null;
  }>;
};

function nullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

export function isDashboardData(value: unknown): value is DashboardData {
  if (!isRecord(value) || !isRecord(value.account)) return false;
  const account = value.account;
  if (typeof account.username !== "string" || !nullableString(account.email)
    || !nullableString(account.createtime) || !nullableString(account.lastlogintime)) return false;
  if (value.billing !== null) {
    if (!isRecord(value.billing)) return false;
    const { cash, premium_end } = value.billing;
    if (!((cash === null || typeof cash === "number" || typeof cash === "string") && nullableString(premium_end))) return false;
  }
  if (!isRecord(value.overview) || !Array.isArray(value.characters)) return false;
  const overview = value.overview;
  if (!["players_online", "registered_accounts", "active_characters"].every((key) => Number.isSafeInteger(overview[key]) && (overview[key] as number) >= 0)) return false;
  return value.characters.every((character) => isRecord(character)
    && Number.isSafeInteger(character.serial) && (character.serial as number) > 0
    && typeof character.name === "string" && typeof character.level === "number"
    && typeof character.race === "number" && typeof character.class_code === "string"
    && (character.class_name === null || typeof character.class_name === "string")
    && (character.guild_name === null || typeof character.guild_name === "string")
    && (character.total_play_minutes === null || typeof character.total_play_minutes === "number"));
}
