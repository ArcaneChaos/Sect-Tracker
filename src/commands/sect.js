import { SlashCommandBuilder, EmbedBuilder, AttachmentBuilder, MessageFlags } from 'discord.js';
import { PATHS, REALMS, STAGES, toChoices, formatBR } from '../lib/constants.js';
import {
  upsertMember, getMember, listMembers, setApproval, removeMember,
  setOptOut, getBrHistory, getGuildTotals,
} from '../db.js';
import { renderLeaderboardChart, renderGrowthChart, renderPathDistributionChart, renderRealmDistributionChart } from '../lib/charts.js';
import { isAdmin } from '../lib/permissions.js';

export const data = new SlashCommandBuilder()
  .setName('sect')
  .setDescription('Sect member tracker')
  // --- self-service ---
  .addSubcommand((sc) => sc.setName('register')
    .setDescription('Register or update your sect profile')
    .addStringOption((o) => o.setName('ign').setDescription('Your in-game username').setRequired(true).setMaxLength(32))
    .addIntegerOption((o) => o.setName('br').setDescription('Your current BR (battle rating)').setRequired(true).setMinValue(0))
    .addStringOption((o) => o.setName('path').setDescription('Cultivation path').setRequired(true).addChoices(...toChoices(PATHS)))
    .addStringOption((o) => o.setName('realm').setDescription('Realm').setRequired(true).addChoices(...toChoices(REALMS)))
    .addStringOption((o) => o.setName('stage').setDescription('Stage').setRequired(true).addChoices(...toChoices(STAGES)))
    .addStringOption((o) => o.setName('companion').setDescription('Companion name (optional)').setMaxLength(32))
    .addBooleanOption((o) => o.setName('f2p').setDescription('Are you free-to-play?')))
  .addSubcommand((sc) => sc.setName('optout')
    .setDescription('Opt in/out of giveaways')
    .addBooleanOption((o) => o.setName('out').setDescription('True to opt out, false to opt back in').setRequired(true)))
  // --- viewing ---
  .addSubcommand((sc) => sc.setName('profile')
    .setDescription("View a member's profile")
    .addUserOption((o) => o.setName('member').setDescription('Member to view (defaults to you)')))
  .addSubcommand((sc) => sc.setName('leaderboard').setDescription('BR leaderboard chart'))
  .addSubcommand((sc) => sc.setName('growth')
    .setDescription("View a member's BR growth over time")
    .addUserOption((o) => o.setName('member').setDescription('Member to view (defaults to you)')))
  .addSubcommand((sc) => sc.setName('stats').setDescription('Sect-wide path/realm distribution charts'))
  // --- admin ---
  .addSubcommand((sc) => sc.setName('approve')
    .setDescription('[Admin] Approve a member so they appear in leaderboards/giveaways')
    .addUserOption((o) => o.setName('member').setDescription('Member to approve').setRequired(true)))
  .addSubcommand((sc) => sc.setName('remove')
    .setDescription('[Admin] Remove a member from the tracker')
    .addUserOption((o) => o.setName('member').setDescription('Member to remove').setRequired(true)))
  .addSubcommand((sc) => sc.setName('raffle')
    .setDescription('[Admin] Pick a random winner among approved members')
    .addBooleanOption((o) => o.setName('f2p_only').setDescription('Restrict to F2P members only')))
  .addSubcommand((sc) => sc.setName('companion_roulette')
    .setDescription('[Admin] Randomly pick a member with no companion assigned yet'))
  .addSubcommand((sc) => sc.setName('export')
    .setDescription('[Admin] Export the roster as a CSV file'));

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;

  switch (sub) {
    case 'register': return handleRegister(interaction, guildId);
    case 'optout': return handleOptOut(interaction, guildId);
    case 'profile': return handleProfile(interaction, guildId);
    case 'leaderboard': return handleLeaderboard(interaction, guildId);
    case 'growth': return handleGrowth(interaction, guildId);
    case 'stats': return handleStats(interaction, guildId);
    case 'approve': return handleApprove(interaction, guildId);
    case 'remove': return handleRemove(interaction, guildId);
    case 'raffle': return handleRaffle(interaction, guildId);
    case 'companion_roulette': return handleCompanionRoulette(interaction, guildId);
    case 'export': return handleExport(interaction, guildId);
    default:
      return interaction.reply({ content: 'Unknown subcommand.', flags: MessageFlags.Ephemeral });
  }
}

// --- self-service handlers ---

async function handleRegister(interaction, guildId) {
  const ign = interaction.options.getString('ign');
  const br = interaction.options.getInteger('br');
  const path = interaction.options.getString('path');
  const realm = interaction.options.getString('realm');
  const stage = interaction.options.getString('stage');
  const companion = interaction.options.getString('companion');
  const f2p = interaction.options.getBoolean('f2p') ?? false;

  // Identified only by Discord's own user ID — never a name, email, or IP.
  const discordId = interaction.user.id;

  const member = upsertMember({ discordId, guildId, ign, br, path, realm, stage, companion, isF2p: f2p });

  const embed = new EmbedBuilder()
    .setColor(0x10b981)
    .setTitle(`Profile saved: ${member.ign}`)
    .setDescription(member.is_approved ? 'Your profile is approved and visible in the roster.' : 'Saved. An admin still needs to `/sect approve` you before you show up on leaderboards/giveaways.')
    .addFields(
      { name: 'BR', value: formatBR(member.br), inline: true },
      { name: 'Path', value: `${path} · ${realm} (${stage})`, inline: true },
      { name: 'F2P', value: f2p ? 'Yes' : 'No', inline: true },
    );

  return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

async function handleOptOut(interaction, guildId) {
  const out = interaction.options.getBoolean('out');
  setOptOut(interaction.user.id, guildId, out);
  return interaction.reply({
    content: out ? 'You have opted out of giveaways.' : 'You have opted back in to giveaways.',
    flags: MessageFlags.Ephemeral,
  });
}

// --- viewing handlers ---

async function handleProfile(interaction, guildId) {
  const target = interaction.options.getUser('member') || interaction.user;
  const member = getMember(target.id, guildId);
  if (!member) {
    return interaction.reply({ content: `${target.id === interaction.user.id ? "You haven't" : `${target.username} hasn't`} registered yet. Use \`/sect register\`.`, flags: MessageFlags.Ephemeral });
  }

  const trend = member.previous_br != null ? member.br - member.previous_br : null;
  const embed = new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle(member.ign)
    .addFields(
      { name: 'BR', value: `${formatBR(member.br)}${trend != null ? ` (${trend >= 0 ? '+' : ''}${formatBR(trend)})` : ''}`, inline: true },
      { name: 'Path', value: `${member.path} · ${member.realm} (${member.stage})`, inline: true },
      { name: 'Companion', value: member.companion || 'None', inline: true },
      { name: 'F2P', value: member.is_f2p ? 'Yes' : 'No', inline: true },
      { name: 'Approved', value: member.is_approved ? 'Yes' : 'No', inline: true },
      { name: 'Last updated', value: new Date(member.last_updated).toLocaleDateString(), inline: true },
    );

  return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

async function handleLeaderboard(interaction) {
  await interaction.deferReply();
  const members = listMembers(interaction.guildId, { approvedOnly: true });
  if (members.length === 0) return interaction.editReply('No approved members yet.');

  const buffer = await renderLeaderboardChart(members);
  const attachment = new AttachmentBuilder(buffer, { name: 'leaderboard.png' });
  return interaction.editReply({ files: [attachment] });
}

async function handleGrowth(interaction, guildId) {
  const target = interaction.options.getUser('member') || interaction.user;
  const member = getMember(target.id, guildId);
  if (!member) return interaction.reply({ content: 'That member has not registered yet.', flags: MessageFlags.Ephemeral });

  await interaction.deferReply();
  const history = getBrHistory(target.id, guildId);
  if (history.length < 2) return interaction.editReply(`${member.ign} needs at least 2 recorded updates to show a growth chart. Keep using \`/sect register\` over time!`);

  const buffer = await renderGrowthChart(member.ign, history);
  const attachment = new AttachmentBuilder(buffer, { name: 'growth.png' });
  return interaction.editReply({ files: [attachment] });
}

async function handleStats(interaction) {
  await interaction.deferReply();
  const members = listMembers(interaction.guildId, { approvedOnly: true });
  if (members.length === 0) return interaction.editReply('No approved members yet.');

  const [pathBuf, realmBuf] = await Promise.all([
    renderPathDistributionChart(members),
    renderRealmDistributionChart(members),
  ]);
  const totals = getGuildTotals(interaction.guildId);

  const embed = new EmbedBuilder()
    .setColor(0x3b82f6)
    .setTitle('Sect Overview')
    .addFields(
      { name: 'Members', value: `${totals.memberCount}`, inline: true },
      { name: 'Total BR', value: formatBR(totals.totalBr), inline: true },
      { name: 'Average BR', value: formatBR(Math.round(totals.avgBr)), inline: true },
    );

  return interaction.editReply({
    embeds: [embed],
    files: [
      new AttachmentBuilder(pathBuf, { name: 'paths.png' }),
      new AttachmentBuilder(realmBuf, { name: 'realms.png' }),
    ],
  });
}

// --- admin handlers ---

async function handleApprove(interaction, guildId) {
  if (!isAdmin(interaction)) return interaction.reply({ content: 'Admins only.', flags: MessageFlags.Ephemeral });
  const target = interaction.options.getUser('member');
  const member = getMember(target.id, guildId);
  if (!member) return interaction.reply({ content: 'That user has not registered.', flags: MessageFlags.Ephemeral });

  setApproval(target.id, guildId, true);
  return interaction.reply({ content: `Approved ${member.ign}.`, flags: MessageFlags.Ephemeral });
}

async function handleRemove(interaction, guildId) {
  if (!isAdmin(interaction)) return interaction.reply({ content: 'Admins only.', flags: MessageFlags.Ephemeral });
  const target = interaction.options.getUser('member');
  const member = getMember(target.id, guildId);
  if (!member) return interaction.reply({ content: 'That user has no profile to remove.', flags: MessageFlags.Ephemeral });

  removeMember(target.id, guildId);
  return interaction.reply({ content: `Removed ${member.ign} from the tracker.`, flags: MessageFlags.Ephemeral });
}

async function handleRaffle(interaction, guildId) {
  if (!isAdmin(interaction)) return interaction.reply({ content: 'Admins only.', flags: MessageFlags.Ephemeral });
  const f2pOnly = interaction.options.getBoolean('f2p_only') ?? false;

  let pool = listMembers(guildId, { approvedOnly: true }).filter((m) => !m.opt_out_giveaways);
  if (f2pOnly) pool = pool.filter((m) => m.is_f2p);
  if (pool.length === 0) return interaction.reply('No eligible members for a raffle right now.');

  const winner = pool[Math.floor(Math.random() * pool.length)];
  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle('🎉 Raffle Winner!')
    .setDescription(`**${winner.ign}**`)
    .setFooter({ text: `Drawn from ${pool.length} eligible member${pool.length === 1 ? '' : 's'}` });

  return interaction.reply({ embeds: [embed] });
}

async function handleCompanionRoulette(interaction, guildId) {
  if (!isAdmin(interaction)) return interaction.reply({ content: 'Admins only.', flags: MessageFlags.Ephemeral });

  const pool = listMembers(guildId, { approvedOnly: true }).filter((m) => !m.companion && !m.opt_out_giveaways);
  if (pool.length === 0) return interaction.reply('Everyone eligible already has a companion.');

  const winner = pool[Math.floor(Math.random() * pool.length)];
  const embed = new EmbedBuilder()
    .setColor(0xec4899)
    .setTitle('💗 Destiny Match!')
    .setDescription(`**${winner.ign}** gets a new companion assignment.`)
    .setFooter({ text: `Drawn from ${pool.length} member${pool.length === 1 ? '' : 's'} without a companion` });

  return interaction.reply({ embeds: [embed] });
}

async function handleExport(interaction, guildId) {
  if (!isAdmin(interaction)) return interaction.reply({ content: 'Admins only.', flags: MessageFlags.Ephemeral });

  const members = listMembers(guildId);
  const header = 'ign,br,path,realm,stage,companion,is_f2p,is_approved,last_updated\n';
  const rows = members.map((m) => [
    m.ign, m.br, m.path, m.realm, m.stage, m.companion || '', m.is_f2p, m.is_approved, m.last_updated,
  ].join(',')).join('\n');

  const attachment = new AttachmentBuilder(Buffer.from(header + rows, 'utf-8'), { name: 'roster.csv' });
  return interaction.reply({ files: [attachment], flags: MessageFlags.Ephemeral });
}
