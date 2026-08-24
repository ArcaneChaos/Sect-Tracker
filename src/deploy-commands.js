import { REST, Routes } from 'discord.js';
import 'dotenv/config';
import * as sect from './commands/sect.js';

const commands = [sect.data.toJSON()];

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

async function main() {
  try {
    const route = process.env.GUILD_ID
      ? Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID)
      : Routes.applicationCommands(process.env.CLIENT_ID);

    console.log(`Registering ${commands.length} command(s) ${process.env.GUILD_ID ? `to guild ${process.env.GUILD_ID} (instant)` : 'globally (~1hr propagation)'}...`);
    await rest.put(route, { body: commands });
    console.log('Done.');
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

main();
