console.log('🔄 Initializing PrimonProto...');

// Check environment
console.log('🌍 Environment check:');
console.log('- PORT:', process.env.PORT ? 'Set' : 'Not set');
console.log('- DATABASE_URL:', process.env.DATABASE_URL ? 'Set' : 'Not set');

const Module = require('module');
const originalRequire = Module.prototype.require;
const execSync = require('child_process').execSync;
const fs = require('fs');

// Import database module if DATABASE_URL is available
let db;
if (process.env.DATABASE_URL) {
    console.log('💾 Initializing database connection...');
    db = require('./database');
    db.initDatabase().then(() => {
        console.log('✅ Database initialized successfully');
    }).catch(err => {
        console.error('❌ Database initialization failed:', err);
    });
} else {
    console.log('⚠️ No DATABASE_URL found, skipping database initialization');
}

// Import the Heroku web server if we're on Heroku
let webServer;
if (process.env.PORT) {
    console.log('🌐 Initializing Heroku web server...');
    webServer = require('./heroku-web');
    console.log('✅ Heroku environment detected, web server started');
} else {
    console.log('⚠️ No PORT found, running in local mode');
}

const installedPackages = new Set();
Module.prototype.require = function (packageName) {
  try {
    return originalRequire.apply(this, arguments);
  } catch (err) {
    if (err.code === 'MODULE_NOT_FOUND' && !packageName.startsWith('.')) {
      if (!installedPackages.has(packageName)) {
        console.log(`Package ${packageName} not found. Installing...`);

        const isTermux = process?.env?.PREFIX === '/data/data/com.termux/files/usr';

        try {
          execSync(`npm install ${packageName}`, { stdio: 'ignore' });
          installedPackages.add(packageName);

          return originalRequire.apply(this, arguments);
        } catch (installError) {
          if (isTermux) {
            console.log('⚠️ Termux detected. Skipping installation of unsupported ' + packageName + ' module. Some features may not work.');
          } else {
            console.error(`Package installation error: ${installError.message}`);
          }
        }
      }
    }
    throw err;
  }
};

const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion, downloadContentFromMessage } = require('@whiskeysockets/baileys');
const axios = require('axios');
const pino = require('pino');
require('./events');
var currentVersion = "", versionCheckInterval = 180
var sock;


setInterval(async () => {
  fs.writeFileSync("./database.json", JSON.stringify(global.database, null, 2));
  versionCheckInterval--
  if (versionCheckInterval <= 0) {
    var getLatestCommit = await axios.get("https://api.github.com/repos/phaticusthiccy/PrimonProto/commits")

    if (currentVersion == "") {
      currentVersion = getLatestCommit.data[0].sha
    } else {
      if (getLatestCommit.data[0].sha != currentVersion) {
        currentVersion = getLatestCommit.data[0].sha
        await sock.sendMessage(sock.user.id, { image: { url: "./src/new_version.png" }, caption: "*🆕 New Version Available!*\n\n_Please update your bot via_ ```.update```" });
      }
    }
    versionCheckInterval = 180
  }
}, 5000);

/**
 * Configures the logger with the specified options.
 */
const logger = pino({
  level: "silent",
  customLevels: {
    trace: 10000,
    debug: 10000,
    info: 10000,
    warn: 10000,
    error: 10000,
    fatal: 10000,
  },
});

async function Primon() {
  console.log('🚀 Starting Primon bot...');

  const { version } = await fetchLatestBaileysVersion();
  console.log('📱 Baileys version:', version);

  // Load session from database if available, otherwise start fresh
  let authState;
  if (db && process.env.DATABASE_URL && process.env.RESET_SESSION !== 'true') {
    try {
      const savedSession = await db.loadSession('whatsapp_auth');
      const savedKeys = await db.loadAuthKeys();

      if (savedSession) {
        console.log('Loading session from database...');
        const creds = JSON.parse(savedSession);
        authState = {
          state: {
            creds: creds,
            keys: {
              get: (type, ids) => {
                // Load keys from database or return empty
                const typeKeys = savedKeys[type] || {};
                if (ids) {
                  return ids.map(id => typeKeys[id]).filter(Boolean);
                }
                return Object.values(typeKeys);
              },
              set: async (data) => {
                // Save keys to database
                if (db && process.env.DATABASE_URL) {
                  try {
                    const currentKeys = await db.loadAuthKeys();
                    const updatedKeys = { ...currentKeys, ...data };
                    await db.saveAuthKeys(updatedKeys);
                    console.log('Auth keys saved to database');
                  } catch (error) {
                    console.error('Failed to save auth keys to database:', error);
                  }
                }
              }
            }
          },
          saveCreds: async (creds) => {
            // Save credentials to database
            if (db && process.env.DATABASE_URL) {
              try {
                const sessionData = JSON.stringify(creds);
                await db.saveSession('whatsapp_auth', sessionData);
                console.log('Session credentials saved to database');
              } catch (error) {
                console.error('Failed to save session to database:', error);
              }
            }
          }
        };
      } else {
        console.log('No saved session in database, starting fresh session');
        // Create a fresh auth state that will save to database
        authState = {
          state: {
            creds: {},
            keys: {
              get: () => [],
              set: async (data) => {
                // Save keys to database
                if (db && process.env.DATABASE_URL) {
                  try {
                    await db.saveAuthKeys(data);
                    console.log('Auth keys saved to database');
                  } catch (error) {
                    console.error('Failed to save auth keys to database:', error);
                  }
                }
              }
            }
          },
          saveCreds: async (creds) => {
            // Save credentials to database
            if (db && process.env.DATABASE_URL) {
              try {
                const sessionData = JSON.stringify(creds);
                await db.saveSession('whatsapp_auth', sessionData);
                console.log('Session credentials saved to database');
              } catch (error) {
                console.error('Failed to save session to database:', error);
              }
            }
          }
        };
      }
    } catch (error) {
      console.error('Error loading session from database:', error);
      console.log('Starting fresh session due to database error');
      // Create a fresh auth state that will save to database
      authState = {
        state: {
          creds: {},
          keys: {
            get: () => [],
            set: async (data) => {
              // Save keys to database
              if (db && process.env.DATABASE_URL) {
                try {
                  await db.saveAuthKeys(data);
                  console.log('Auth keys saved to database');
                } catch (error) {
                  console.error('Failed to save auth keys to database:', error);
                }
              }
            }
          }
        },
        saveCreds: async (creds) => {
          // Save credentials to database
          if (db && process.env.DATABASE_URL) {
            try {
              const sessionData = JSON.stringify(creds);
              await db.saveSession('whatsapp_auth', sessionData);
              console.log('Session credentials saved to database');
            } catch (error) {
              console.error('Failed to save session to database:', error);
            }
          }
        }
      };
    }
  } else {
    console.log('No database available, using file system auth');
    authState = await useMultiFileAuthState(__dirname + "/session/");
  }

  const { state, saveCreds } = authState;

  sock = makeWASocket({
    logger,
    markOnlineOnConnect: false,
    browser: ["PrimonProto", "Safari", "1.0.0"],
    auth: state,
    version: version,
  });

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qr)}`;
      console.log('🔴 DO NOT SCAN THE TEXT BELOW 🔴');
      console.log('👇 OPEN THIS URL AND SCAN THE QR CODE IMAGE 👇');
      console.log(qrCodeUrl);
      
      // For Heroku, update the web server with QR code URL
      if (process.env.PORT && webServer && webServer.setQrCodeUrl) {
        webServer.setQrCodeUrl(qrCodeUrl);
        console.log('⚠️ HEROKU DEPLOYMENT: QR code is now available on the web interface ⚠️');
        console.log(`⚠️ Visit your app URL to scan the QR code: https://<your-app-name>.herokuapp.com ⚠️`);
      }
    }

    if (connection === 'close') {
        const reason = lastDisconnect?.error?.output?.statusCode;
        console.log(`Connection closed. Reason: ${reason}`);
        console.error('Full disconnection error:', lastDisconnect?.error);

        // Log for Heroku
        if (process.env.PORT) {
            console.log(`Heroku: Connection closed. Reason: ${reason}`);
        }

        // Reconnect logic based on error code
        if (reason === 401) {
            console.log('❌ Connection closed permanently. Please rescan the QR code.');
        } else if (reason === 405) {
            console.log('⚠️ Error 405: Method Not Allowed');
            console.log('This usually means:');
            console.log('1. WhatsApp session is being used on another device');
            console.log('2. You need to logout from WhatsApp Web/Desktop on other devices');
            console.log('3. Session might be corrupted - consider deleting session folder and rescanning QR');
            console.log('Attempting to reconnect in 5 seconds...');
            setTimeout(() => Primon(), 5000);
        } else if (reason === 515) {
            console.log('⚠️ Stream Error - Reconnecting...');
            Primon();
        } else {
            console.log('Reconnecting...');
            Primon();
        }
    } else if (connection === 'open') {
        console.log('The connection is opened.');
        const usrId = sock.user.id;
        const mappedId = usrId.split(':')[0] + `@s.whatsapp.net`;
        
        // Log for Heroku
        if (process.env.PORT) {
            console.log(`Heroku: Connected as ${sock.user?.name || usrId}`);
        }
        
        if (!global.similarity) global.similarity = await import('string-similarity-js');
        await sock.sendMessage(mappedId, { text: "_Primon Online!_\n\n_Use_ ```" + global.handlers[0] + "menu``` _to see the list of commands._" });
    }
});

  sock.ev.on("messages.upsert", async (msg) => {
    try {
      if (!msg.hasOwnProperty("messages") || msg.messages.length === 0) return;

      for (let {pushName, key} of msg.messages) {
        if (pushName) {
          const sender = key.participant ||(key.fromMe? sock.user.id.split(":")[0] + "@s.whatsapp.net": key.remoteJid);
          global.database.users[sender] = pushName;
        }
      }

      const rawMessage = structuredClone(msg);
      msg = msg.messages[0];
      const quotedMessage = msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      msg.quotedMessage = quotedMessage;

      if ((msg.key && msg.key.remoteJid === "status@broadcast")) return;
      if (global.database.blacklist.includes(msg.key.remoteJid) && !msg.key.fromMe) return;

      if (msg.key.participant == undefined) {
        if (msg.key.fromMe == false) {
          msg.key.participant = msg.key.remoteJid
        } else {
          msg.key.participant = sock.user.id.split(':')[0] + `@s.whatsapp.net` 
        }
      }

      if (global.database.afkMessage.active && (!msg.key.fromMe && !global.database.sudo.includes(msg.key.participant.split('@')[0]))) {
        if (msg.key.remoteJid.includes("@s.whatsapp.net")) {
          if (global.database.afkMessage.type == "text") {
            await sock.sendMessage(msg.key.remoteJid, { text: global.database.afkMessage.content });
          } else {
            var mediaPath = `./src/afk.${global.database.afkMessage.type}`;
            fs.writeFileSync(mediaPath, global.database.afkMessage.media, "base64");
            if (global.database.afkMessage.type == "video") {
              await sock.sendMessage(msg.key.remoteJid, { video: { url: mediaPath }, caption: global.database.afkMessage.content == "" ? undefined : global.database.afkMessage.content }, { quoted: rawMessage.messages[0] });
            } else {
              await sock.sendMessage(msg.key.remoteJid, { image: { url: mediaPath }, caption: global.database.afkMessage.content == "" ? undefined : global.database.afkMessage.content }, { quoted: rawMessage.messages[0] });
            }
            try { fs.unlinkSync(mediaPath) } catch {}
            return;
          }
        } else {
          if (rawMessage.messages[0]?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.includes(sock.user.id.split(':')[0] + `@s.whatsapp.net`)) {
            if (global.database.afkMessage.type == "text") {
              await sock.sendMessage(msg.key.remoteJid, { text: global.database.afkMessage.content }, { quoted: rawMessage.messages[0] });
            } else {
              var mediaPath = `./src/afk.${global.database.afkMessage.type}`;
              fs.writeFileSync(mediaPath, global.database.afkMessage.media, "base64");
              if (global.database.afkMessage.type == "video") {
                await sock.sendMessage(msg.key.remoteJid, { video: { url: mediaPath }, caption: global.database.afkMessage.content == "" ? undefined : global.database.afkMessage.content }, { quoted: rawMessage.messages[0] });
              } else {
                await sock.sendMessage(msg.key.remoteJid, { image: { url: mediaPath }, caption: global.database.afkMessage.content == "" ? undefined : global.database.afkMessage.content }, { quoted: rawMessage.messages[0] });
              }
              try { fs.unlinkSync(mediaPath) } catch {}
              return;
            }
          }
          if (rawMessage.messages[0]?.message?.extendedTextMessage?.contextInfo?.participant == sock.user.id.split(':')[0] + `@s.whatsapp.net`) {
            if (global.database.afkMessage.type == "text") {
              await sock.sendMessage(msg.key.remoteJid, { text: global.database.afkMessage.content });
            } else {
              var mediaPath = `./src/afk.${global.database.afkMessage.type}`;
              fs.writeFileSync(mediaPath, global.database.afkMessage.media, "base64");
              if (global.database.afkMessage.type == "video") {
                await sock.sendMessage(msg.key.remoteJid, { video: { url: mediaPath }, caption: global.database.afkMessage.content == "" ? undefined : global.database.afkMessage.content });
              } else {
                await sock.sendMessage(msg.key.remoteJid, { image: { url: mediaPath }, caption: global.database.afkMessage.content == "" ? undefined : global.database.afkMessage.content });
              }
              try { fs.unlinkSync(mediaPath) } catch {}
              return;
            }
          }
        }
        return;
      }

      await start_command(msg, sock, rawMessage);

    } catch (error) {
      console.log(error);
      await sock.sendMessage(sock.user.id, { text: `*⚠️ Primon Error:*\n${error}` });
    }
  });

  sock.ev.on("group-participants.update", async (participant) => {
    if (global.database.blacklist.includes(participant.id)) return;
    if (participant.action === 'add') {
      const welcomeMessage = global.database.welcomeMessage.find(welcome => welcome.chat === participant.id);
      if (welcomeMessage) {
        const mediaPath = `./welcome.${welcomeMessage.type}`;
        if (['image', 'video'].includes(welcomeMessage.type)) {
          fs.writeFileSync(mediaPath, welcomeMessage.media, "base64");
          const messageOptions = {
            [welcomeMessage.type]: { url: mediaPath },
            caption: welcomeMessage.content || undefined,
            mentions: participant.participants
          };
          await sock.sendMessage(participant.id, messageOptions);
        } else {
          await sock.sendMessage(participant.id, { text: welcomeMessage.content, mentions: participant.participants });
        }
      }
    } else if (participant.action === 'remove') {
      const goodbyeMessage = global.database.goodbyeMessage.find(goodbye => goodbye.chat === participant.id);
      if (goodbyeMessage) {
        const mediaPath = `./goodbye.${goodbyeMessage.type}`;
        if (['image', 'video'].includes(goodbyeMessage.type)) {
          fs.writeFileSync(mediaPath, goodbyeMessage.media, "base64");
          const messageOptions = {
            [goodbyeMessage.type]: { url: mediaPath },
            caption: goodbyeMessage.content || undefined,
            mentions: participant.participants
          };
          await sock.sendMessage(participant.id, messageOptions);
        } else {
          await sock.sendMessage(participant.id, { text: goodbyeMessage.content, mentions: participant.participants });
        }
      }
    }
  })

  sock.ev.on('creds.update', async (creds) => {
    // Save credentials to file system
    saveCreds(creds);

    // If database is available, also save session data
    if (db && process.env.DATABASE_URL) {
      try {
        const sessionData = JSON.stringify(creds);
        await db.saveSession('whatsapp_auth', sessionData);
        console.log('Session credentials saved to database');
      } catch (error) {
        console.error('Failed to save session to database:', error);
      }
    }
  });

  loadModules(__dirname + "/modules");
}

/**
 * Loads and requires all JavaScript modules from the specified directory path.
 *
 * @param {string} modulePath - The directory path where the modules are located.
 */

function loadModules(modulePath, logger = true, refresh = false) {
  fs.readdirSync(modulePath).forEach((file) => {
    if (file.endsWith(".js")) {
      if (refresh) {
        delete require.cache[require.resolve(`${modulePath}/${file}`)];
        logger ? console.log(`Reloading plugin: ${file}`) : null;
        require(`${modulePath}/${file}`);
      } else {
        logger ? console.log(`Loading plugin: ${file}`) : null;
      }
    }
  });
}
global.loadModules = loadModules;
Primon();

/**
 * Downloads media from a WhatsApp message and saves it to the specified file path.
 *
 * @param {Object} message - The WhatsApp message object containing the media.
 * @param {string} type - The type of the media (e.g. "image", "video", "document").
 * @param {string} filepath - The file path to save the downloaded media.
 * @returns {Promise<void>} - A Promise that resolves when the media has been downloaded and saved.
 */
global.downloadMedia = async (message, type, filepath) => {
  const stream = await downloadContentFromMessage(
    {
      url: message.url,
      directPath: message.directPath,
      mediaKey: message.mediaKey,
    },
    type
  );

  const writeStream = fs.createWriteStream(filepath);
  const { pipeline } = require("stream/promises");
  await pipeline(stream, writeStream);
};/**
 * Checks if the number is an admin in the group.
 *
 * @param {Object} msg - The message object.
 * @param {Object} sock - The WhatsApp socket object.
 * @param {string} groupId - The ID of the group to check.
 * @param {string|boolean} number - Optional number. If false, the bot's own number is used.
 * @returns {Promise<boolean>} - Returns true if the bot is an admin, otherwise false.
 */

global.checkAdmin = async function (msg, sock, groupId, number = false) {
  try {
    const groupMetadata = await sock.groupMetadata(groupId);
    let Number = number ? number : sock.user.id.split(":")[0] + "@s.whatsapp.net";
    return groupMetadata.participants.some(participant =>
      participant.id === Number && participant.admin
    );
  } catch (error) {
    console.error("An error occurred while checking admin status: ", error);
    return false;
  }
};

global.getAdmins = async function (groupId) {
  try {
    const groupMetadata = await sock.groupMetadata(groupId);
    const admins = groupMetadata.participants.filter(p => p.admin === 'admin' || p.admin === 'superadmin').map(p => p.id);
    return admins
  } catch (error) {
    console.error("An error occurred while getting admin list: ", error);
    return [];
  }
};
/**
 * Downloads the contents of the given URL as an arraybuffer.
 *
 * @param {string} url - The URL to download.
 * @returns {Promise<ArrayBuffer>} - A Promise that resolves to the arraybuffer, or an empty string if the download fails.
 */
global.downloadarraybuffer = async function (url) {
  try {
    const response = await axios.get(url, { responseType: "arraybuffer" });
    return response.data;
  } catch (error) {
    return ""
  }
}

Object.defineProperty(global, "sock", {
  get: function () {
    return sock;
  },
  set: function (newSock) {
    sock = newSock;
  },
  configurable: true
});