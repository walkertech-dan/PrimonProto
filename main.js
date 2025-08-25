const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion, DisconnectReason, downloadContentFromMessage } = require('@whiskeysockets/baileys');
const pino = require('pino');
const { Boom } = require('@hapi/boom');
const fs = require('fs');
const axios = require('axios');
require('./events');

// --- Global Setup ---
var currentVersion = "";
var versionCheckInterval = 180;
let sock;

// --- Logger Configuration ---
const logger = pino({ level: "silent" });

// --- Main Connection Logic ---
async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState(__dirname + "/session/");
    const { version } = await fetchLatestBaileysVersion();

    sock = makeWASocket({
        logger,
        printQRInTerminal: true,
        auth: state,
        browser: ["PrimonProto", "Safari", "1.0.0"],
        version,
    });

    // --- Event Handlers ---
    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            console.log('QR code received, please scan with your phone.');
        }

        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error instanceof Boom) && lastDisconnect.error.output.statusCode !== DisconnectReason.loggedOut;
            console.log('Connection closed due to:', lastDisconnect.error, ', reconnecting:', shouldReconnect);

            if (shouldReconnect) {
                connectToWhatsApp();
            } else {
                 console.log('Connection closed permanently. If you see this on startup, please delete the session folder and restart.');
            }
        } else if (connection === 'open') {
            console.log('The connection is opened successfully.');
            const usrId = sock.user.id;
            const mappedId = usrId.split(':')[0] + `@s.whatsapp.net`;
            if (!global.similarity) global.similarity = await import('string-similarity-js');
            await sock.sendMessage(mappedId, { text: "_Primon Online!_\n\n_Use_ ```" + global.handlers[0] + "menu``` _to see the list of commands._" });
        }
    });

    sock.ev.on("messages.upsert", async (msg) => {
        try {
            if (!msg.hasOwnProperty("messages") || msg.messages.length === 0) return;

            for (let { pushName, key } of msg.messages) {
                if (pushName) {
                    const sender = key.participant || (key.fromMe ? sock.user.id.split(":")[0] + "@s.whatsapp.net" : key.remoteJid);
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
                    msg.key.participant = msg.key.remoteJid;
                } else {
                    msg.key.participant = sock.user.id.split(':')[0] + `@s.whatsapp.net`;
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
            if (sock && sock.user) {
                await sock.sendMessage(sock.user.id, { text: `*⚠️ Primon Error:*\n${error}` });
            }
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
    });
}

function loadModules(modulePath, logger = true, refresh = false) {
    fs.readdirSync(modulePath).forEach((file) => {
        if (file.endsWith(".js")) {
            if (refresh) {
                delete require.cache[require.resolve(`${modulePath}/${file}`)];
            }
            if (logger) console.log(`Loading plugin: ${file}`);
            require(`${modulePath}/${file}`);
        }
    });
}
global.loadModules = loadModules;

// Start the bot
loadModules(__dirname + "/modules");
connectToWhatsApp().catch(err => console.log("Unhandled promise rejection:", err));

// --- Database saving and version check interval ---
setInterval(async () => {
    try {
        if (global.database) {
            fs.writeFileSync("./database.json", JSON.stringify(global.database, null, 2));
        }
        versionCheckInterval--;
        if (versionCheckInterval <= 0) {
            var getLatestCommit = await axios.get("https://api.github.com/repos/phaticusthiccy/PrimonProto/commits");

            if (currentVersion == "") {
                currentVersion = getLatestCommit.data[0].sha;
            } else {
                if (getLatestCommit.data[0].sha != currentVersion) {
                    currentVersion = getLatestCommit.data[0].sha;
                    if (sock && sock.user) {
                         await sock.sendMessage(sock.user.id, { image: { url: "./src/new_version.png" }, caption: "*🆕 New Version Available!*\n\n_Please update your bot via_ ```.update```" });
                    }
                }
            }
            versionCheckInterval = 180;
        }
    } catch (e) {
        console.log("Could not check for updates or save database.", e);
    }
}, 5000);

global.downloadMedia = async (message, type, filepath) => {
    const stream = await downloadContentFromMessage({
        url: message.url,
        directPath: message.directPath,
        mediaKey: message.mediaKey,
    }, type);

    const writeStream = fs.createWriteStream(filepath);
    const { pipeline } = require("stream/promises");
    await pipeline(stream, writeStream);
};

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
        return admins;
    } catch (error) {
        console.error("An error occurred while getting admin list: ", error);
        return [];
    }
};

global.downloadarraybuffer = async function (url) {
    try {
        const response = await axios.get(url, { responseType: "arraybuffer" });
        return response.data;
    } catch (error) {
        return "";
    }
};

Object.defineProperty(global, "sock", {
    get: function () {
      return sock;
    },
    set: function (newSock) {
      sock = newSock;
    },
    configurable: true
});