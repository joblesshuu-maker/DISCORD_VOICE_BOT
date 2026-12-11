'use strict';
/**
 * Aadi Discord Voice Bot — Gameplay Live ke liye.
 *
 * Kaam: Discord voice channel join karke sab users ki awaaz
 * receive karta hai, Opus decode karke 48 kHz mono PCM me mix
 * karta hai, aur WebSocket par phone app (Gameplay Live) ko
 * bhejta hai. App us awaaz ko mic + game + music ke saath
 * stream me mix kar deta hai.
 *
 * Token KABHI code me mat likho — hosting par environment
 * variable DISCORD_TOKEN set karo (README dekho).
 *
 * Env vars:
 *   DISCORD_TOKEN  (zaroori) bot token, Developer Portal se
 *   PORT           hosting deta hai (Railway/Render), default 8080
 *   ACCESS_KEY     (optional) set ho to app ko URL me
 *                  ?key=ACCESS_KEY lagana padega — bina key
 *                  wala koi bhi awaaz nahi sun sakta
 *   PREFIX         prefix command ka nishan, default "!"
 *   WELCOME_CHANNEL_ID (optional) welcome message kis channel
 *                  me jaye (channel par right-click -> Copy
 *                  Channel ID; Developer Mode ON chahiye).
 *                  Na do to server ka system channel, warna
 *                  "welcome"/"general" naam wala pehla channel.
 *   WELCOME_MESSAGE (optional) apna welcome text; {user} =
 *                  naye member ka mention, {server} = server
 *                  ka naam, {count} = kul members.
 *                  WELCOME_MESSAGE=off likho to welcome band.
 */
const http = require('http');
const { Client, GatewayIntentBits, SlashCommandBuilder, REST, Routes } = require('discord.js');
const {
  joinVoiceChannel,
  getVoiceConnection,
  EndBehaviorType,
  VoiceConnectionStatus,
  entersState,
  generateDependencyReport,
} = require('@discordjs/voice');
const prism = require('prism-media');
const { WebSocketServer, WebSocket } = require('ws');
const { VoiceMixer, stereoToMono, FRAME_SAMPLES } = require('./mixer');

const TOKEN = process.env.DISCORD_TOKEN;
const PORT = parseInt(process.env.PORT || '8080', 10);
const ACCESS_KEY = process.env.ACCESS_KEY || '';
const PREFIX = process.env.PREFIX || '!';
const WELCOME_CHANNEL_ID = process.env.WELCOME_CHANNEL_ID || '';
const WELCOME_MESSAGE = process.env.WELCOME_MESSAGE ||
  'Welcome {user}! **{server}** me tumhara swagat hai. Tum hamare {count}ve member ho. Live me milte hain!';

if (!TOKEN) {
  console.error('DISCORD_TOKEN env var nahi mila. Hosting ke Variables/Environment me DISCORD_TOKEN set karo (README step 4).');
  process.exit(1);
}

console.log(generateDependencyReport());

// ---------------------------------------------------------------- WebSocket
const mixer = new VoiceMixer();
const phoneClients = new Set();

const httpServer = http.createServer((req, res) => {
  // Health check (Railway/Render isse dekhte hain ki bot zinda hai).
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Aadi Discord Voice Bot chal raha hai. Phone clients: ' + phoneClients.size + '\n');
});

const wss = new WebSocketServer({ server: httpServer });
wss.on('connection', (ws, req) => {
  if (ACCESS_KEY) {
    const url = new URL(req.url, 'http://localhost');
    if (url.searchParams.get('key') !== ACCESS_KEY) {
      console.log('Phone connection reject: ACCESS_KEY galat/nahi hai');
      ws.close(4401, 'access key galat hai');
      return;
    }
  }
  phoneClients.add(ws);
  console.log('Phone app jud gaya. Kul clients:', phoneClients.size);
  ws.send(JSON.stringify({ type: 'hello', sampleRate: 48000, channels: 1, frameSamples: FRAME_SAMPLES }));
  ws.on('close', () => {
    phoneClients.delete(ws);
    console.log('Phone app hat gaya. Kul clients:', phoneClients.size);
  });
  ws.on('error', () => phoneClients.delete(ws));
});

// 20 ms tick: mix karke sab phone clients ko bhejo. Pure silence
// wala frame nahi bhejte (DTX) — baat na ho to bandwidth zero.
setInterval(() => {
  if (phoneClients.size === 0) {
    mixer.clear(); // koi sun hi nahi raha, purani awaaz jama mat karo
    return;
  }
  const { pcm, active } = mixer.mixFrame();
  if (!active) return;
  for (const ws of phoneClients) {
    if (ws.readyState === WebSocket.OPEN) ws.send(pcm);
  }
}, 20);

httpServer.listen(PORT, () => console.log('WebSocket server port', PORT, 'par sun raha hai'));

// ---------------------------------------------------------------- Discord
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, // prefix command (!join) ke liye; Portal me ON karna padta hai
    GatewayIntentBits.GuildMembers, // welcome message ke liye; Portal me SERVER MEMBERS INTENT ON karna padta hai
  ],
});

const subscribed = new Set(); // userId jinki awaaz already le rahe hain

function subscribeUser(connection, userId) {
  if (subscribed.has(userId)) return;
  subscribed.add(userId);
  const opusStream = connection.receiver.subscribe(userId, {
    end: { behavior: EndBehaviorType.Manual },
  });
  const decoder = new prism.opus.Decoder({ rate: 48000, channels: 2, frameSize: 960 });
  opusStream.pipe(decoder);
  decoder.on('data', (stereoPcm) => mixer.push(userId, stereoToMono(stereoPcm)));
  const cleanup = () => {
    subscribed.delete(userId);
    mixer.remove(userId);
  };
  opusStream.on('error', cleanup);
  decoder.on('error', cleanup);
  console.log('Awaaz lena shuru:', userId);
}

async function joinChannel(guild, channel) {
  const existing = getVoiceConnection(guild.id);
  if (existing) existing.destroy();
  subscribed.clear();
  mixer.clear();
  const connection = joinVoiceChannel({
    channelId: channel.id,
    guildId: guild.id,
    adapterCreator: guild.voiceAdapterCreator,
    selfDeaf: false, // deaf hue to awaaz milegi hi nahi
    selfMute: true, // bot khud kuch nahi bolta
  });
  connection.receiver.speaking.on('start', (userId) => subscribeUser(connection, userId));
  connection.on(VoiceConnectionStatus.Disconnected, async () => {
    try {
      await Promise.race([
        entersState(connection, VoiceConnectionStatus.Signalling, 5000),
        entersState(connection, VoiceConnectionStatus.Connecting, 5000),
      ]);
    } catch {
      connection.destroy();
      subscribed.clear();
      mixer.clear();
      console.log('Voice connection toot gaya, band kar diya');
    }
  });
  await entersState(connection, VoiceConnectionStatus.Ready, 15000);
  return connection;
}

function leaveGuild(guildId) {
  const connection = getVoiceConnection(guildId);
  if (connection) connection.destroy();
  subscribed.clear();
  mixer.clear();
  return Boolean(connection);
}

const commands = [
  new SlashCommandBuilder().setName('join').setDescription('Bot ko tumhare voice channel me lao'),
  new SlashCommandBuilder().setName('leave').setDescription('Bot ko voice channel se hatao'),
  new SlashCommandBuilder().setName('status').setDescription('Bot + phone connection ki haalat'),
].map((c) => c.toJSON());

client.once('ready', async () => {
  console.log('Bot online:', client.user.tag);
  try {
    const rest = new REST({ version: '10' }).setToken(TOKEN);
    await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
    console.log('Slash commands register ho gaye: /join /leave /status');
  } catch (e) {
    console.error('Slash command register fail (prefix command phir bhi chalega):', e.message);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName === 'join') {
    const channel = interaction.member && interaction.member.voice && interaction.member.voice.channel;
    if (!channel) {
      await interaction.reply({ content: 'Pehle kisi voice channel me jao, phir /join karo.', ephemeral: true });
      return;
    }
    await interaction.deferReply();
    try {
      await joinChannel(interaction.guild, channel);
      await interaction.editReply('Aa gaya **' + channel.name + '** me. Ab Gameplay Live me Discord Voice ON karo, sabki awaaz stream me jayegi.');
    } catch (e) {
      await interaction.editReply('Join nahi ho paya: ' + e.message);
    }
  } else if (interaction.commandName === 'leave') {
    const left = leaveGuild(interaction.guildId);
    await interaction.reply(left ? 'Voice channel chhod diya.' : 'Main kisi voice channel me tha hi nahi.');
  } else if (interaction.commandName === 'status') {
    const conn = getVoiceConnection(interaction.guildId);
    await interaction.reply(
      'Voice: ' + (conn ? 'juda hai' : 'nahi juda') +
      ' | Phone app clients: ' + phoneClients.size +
      ' | Awaaz wale users: ' + subscribed.size,
    );
  }
});

client.on('messageCreate', async (message) => {
  if (message.author.bot || !message.guild) return;
  const text = message.content.trim().toLowerCase();
  if (text === PREFIX + 'join') {
    const channel = message.member && message.member.voice && message.member.voice.channel;
    if (!channel) {
      await message.reply('Pehle kisi voice channel me jao, phir ' + PREFIX + 'join karo.');
      return;
    }
    try {
      await joinChannel(message.guild, channel);
      await message.reply('Aa gaya **' + channel.name + '** me. Gameplay Live me Discord Voice ON karo.');
    } catch (e) {
      await message.reply('Join nahi ho paya: ' + e.message);
    }
  } else if (text === PREFIX + 'leave') {
    const left = leaveGuild(message.guild.id);
    await message.reply(left ? 'Voice channel chhod diya.' : 'Main kisi voice channel me tha hi nahi.');
  } else if (text === PREFIX + 'status') {
    const conn = getVoiceConnection(message.guild.id);
    await message.reply(
      'Voice: ' + (conn ? 'juda hai' : 'nahi juda') +
      ' | Phone app clients: ' + phoneClients.size +
      ' | Awaaz wale users: ' + subscribed.size,
    );
  }
});

// ---------------------------------------------------------------- Welcome
// Naya member server join kare to naam (mention) ke saath welcome
// message. Channel: WELCOME_CHANNEL_ID env var diya ho to wahi,
// warna server ka system channel, warna "welcome"/"general" naam
// wala pehla text channel jaha bot likh sakta hai.
client.on('guildMemberAdd', async (member) => {
  if (member.user.bot) return; // dusre bot ka welcome nahi
  if (WELCOME_MESSAGE.trim().toLowerCase() === 'off') return;
  try {
    const guild = member.guild;
    let channel = null;
    if (WELCOME_CHANNEL_ID) {
      channel = guild.channels.cache.get(WELCOME_CHANNEL_ID) || null;
    }
    if (!channel) channel = guild.systemChannel || null;
    if (!channel || !channel.isTextBased()) {
      channel = guild.channels.cache.find(
        (c) => c.isTextBased() && /welcome|general/i.test(c.name),
      ) || null;
    }
    if (!channel) {
      console.log('Welcome: koi channel nahi mila (WELCOME_CHANNEL_ID set karo)');
      return;
    }
    const text = WELCOME_MESSAGE
      .replaceAll('{user}', '<@' + member.id + '>')
      .replaceAll('{server}', guild.name)
      .replaceAll('{count}', String(guild.memberCount));
    await channel.send(text);
    console.log('Welcome bheja:', member.user.tag, '-> #' + channel.name);
  } catch (e) {
    console.error('Welcome message fail (channel permission check karo):', e.message);
  }
});

client.login(TOKEN).catch((e) => {
  console.error('Discord login fail — token sahi hai? Portal me Message Content Intent ON hai?', e.message);
  process.exit(1);
});
