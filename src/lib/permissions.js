import 'dotenv/config';

const ADMIN_ROLE_NAME = process.env.ADMIN_ROLE_NAME || 'Sect Admin';

export function isAdmin(interaction) {
  if (interaction.memberPermissions?.has('Administrator')) return true;
  const roles = interaction.member?.roles?.cache;
  if (!roles) return false;
  return roles.some((r) => r.name === ADMIN_ROLE_NAME);
}
