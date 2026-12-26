export const navigation = [
  {
    label: "Character",
    icon: "character",
    items: [
      { label: "History Logs", href: "/character/history-logs", icon: "history" },
      { label: "Character Search", href: "/character/character-search", icon: "search" },
      { label: "My Character", href: "/character/my-character", icon: "user" },
      { label: "Fix Character", href: "/character/fix-character", icon: "fix" },
    ],
  },
  {
    label: "Account",
    icon: "user",
    items: [
      { label: "2FA Auth", href: "/account/2fa-auth", icon: "shield" },
      { label: "Change PIN", href: "/account/change-pin", icon: "pin" },
      { label: "Change Password", href: "/account/change-password", icon: "lock" },
    ],
  },
  {
    label: "Server",
    icon: "server",
    items: [
      { label: "Banned Users", href: "/server/banned-users", icon: "ban" },
      { label: "Chip War History", href: "/server/chip-war-history", icon: "flag" },
      { label: "Council List", href: "/server/council-list", icon: "crown" },
      { label: "Leaderboard", href: "/server/leaderboard", icon: "trophy" },
      { label: "Server Status", href: "/server/server-status", icon: "activity" },
      { label: "Server Wealth", href: "/server/server-wealth", icon: "coin" },
    ],
  },
  {
    label: "Admin",
    icon: "shield",
    items: [
      { label: "Admin Management", href: "/admin/management", icon: "shield" },
      { label: "GM Accounts", href: "/admin/gm-accounts", icon: "user" },
      { label: "Give Item", href: "/admin/give-item", icon: "coin" },
      { label: "Give Mass Item", href: "/admin/give-mass-item", icon: "coin" },
      { label: "Edit Inventory", href: "/admin/edit-inventory", icon: "fix" },
      { label: "Smart Transfer", href: "/admin/smart-transfer", icon: "activity" },
      { label: "Give Cash Coin", href: "/admin/give/cash-coin", icon: "coin" },
      { label: "Give Gold Point", href: "/admin/give/gold-point", icon: "coin" },
      { label: "Give Premium Service", href: "/admin/give/premium-service", icon: "coin" },
      { label: "Mass Cash Coin", href: "/admin/give/mass-cash-coin", icon: "coin" },
      { label: "Mass Gold Point", href: "/admin/give/mass-gold-point", icon: "coin" },
      { label: "Mass Premium Service", href: "/admin/give/mass-premium-service", icon: "coin" },
      { label: "GameCP Logs", href: "/admin/gamecp-logs", icon: "history" },
    ],
  },
] as const;
