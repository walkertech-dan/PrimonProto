const fs = require('fs');

addCommand({ pattern: "^show$", access: "all", desc: "_It allows you to view the view once messages._" }, async (msg, match, sock, rawMessage) => {
    const grupId = msg.key.remoteJid;
    if (!msg.quotedMessage) {
        if (msg.key.fromMe) {
            return await sock.sendMessage(grupId, { text: "_Please reply to a view once message!_", edit: msg.key });
        } else {
            return await sock.sendMessage(grupId, { text: "_Please reply to a view once message!_"}, { quoted: rawMessage.messages[0] });
        }
    }

    if (msg.key.fromMe) {
        await sock.sendMessage(msg.key.remoteJid, { delete: msg.key });
    }

    if (msg.quotedMessage?.viewOnceMessage || msg.quotedMessage?.viewOnceMessageV2 || msg.quotedMessage?.viewOnceMessageV2Extension || msg.quotedMessage?.imageMessage || msg.quotedMessage?.videoMessage || msg.quotedMessage?.audioMessage) {
        var viewOnceMessage = msg.quotedMessage?.viewOnceMessage?.message?.imageMessage || 
                             msg.quotedMessage?.viewOnceMessage?.message?.videoMessage || 
                             msg.quotedMessage?.viewOnceMessage?.message?.audioMessage ||
                             msg.quotedMessage?.viewOnceMessageV2?.message?.imageMessage || 
                             msg.quotedMessage?.viewOnceMessageV2?.message?.videoMessage || 
                             msg.quotedMessage?.viewOnceMessageV2?.message?.audioMessage ||
                             msg.quotedMessage?.viewOnceMessageV2Extension?.message || 
                             msg.quotedMessage?.viewOnceMessageV2Extension?.message?.imageMessage || 
                             msg.quotedMessage?.viewOnceMessageV2Extension?.message?.videoMessage || 
                             msg.quotedMessage?.viewOnceMessageV2Extension?.message?.audioMessage ||
                             msg.quotedMessage?.imageMessage || 
                             msg.quotedMessage?.videoMessage ||
                             msg.quotedMessage?.audioMessage;
        
        if ((msg.quotedMessage?.imageMessage && msg.quotedMessage?.imageMessage?.viewOnce !== true) || 
            (msg.quotedMessage?.videoMessage && msg.quotedMessage?.videoMessage?.viewOnce !== true) ||
            (msg.quotedMessage?.audioMessage && msg.quotedMessage?.audioMessage?.viewOnce !== true)) {
            if (msg.key.fromMe) {
                return await sock.sendMessage(grupId, { text: "_Please reply to a view once message!_", edit: msg.key });
            } else {
                return await sock.sendMessage(grupId, { text: "_Please reply to a view once message!_"}, { quoted: rawMessage.messages[0] });
            }
        }
        
        // Determine file extension and media type
        let fileExtension, mediaType;
        if (viewOnceMessage?.imageMessage || msg.quotedMessage?.imageMessage) {
            fileExtension = ".jpg";
            mediaType = "image";
        } else if (viewOnceMessage?.videoMessage || msg.quotedMessage?.videoMessage) {
            fileExtension = ".mp4";
            mediaType = "video";
        } else if (viewOnceMessage?.audioMessage || msg.quotedMessage?.audioMessage) {
            // Check if it's a PTT (Push to Talk) or regular audio
            const isVoiceNote = viewOnceMessage?.audioMessage?.ptt || msg.quotedMessage?.audioMessage?.ptt;
            fileExtension = isVoiceNote ? ".ogg" : ".mp3";
            mediaType = "audio";
        } else {
            // Fallback detection
            if (msg.quotedMessage?.viewOnceMessage?.message?.imageMessage || 
                msg.quotedMessage?.viewOnceMessageV2?.message?.imageMessage ||
                msg.quotedMessage?.viewOnceMessageV2Extension?.message?.imageMessage) {
                fileExtension = ".jpg";
                mediaType = "image";
            } else if (msg.quotedMessage?.viewOnceMessage?.message?.videoMessage || 
                       msg.quotedMessage?.viewOnceMessageV2?.message?.videoMessage ||
                       msg.quotedMessage?.viewOnceMessageV2Extension?.message?.videoMessage) {
                fileExtension = ".mp4";
                mediaType = "video";
            } else if (msg.quotedMessage?.viewOnceMessage?.message?.audioMessage || 
                       msg.quotedMessage?.viewOnceMessageV2?.message?.audioMessage ||
                       msg.quotedMessage?.viewOnceMessageV2Extension?.message?.audioMessage) {
                fileExtension = ".ogg";
                mediaType = "audio";
            }
        }
        
        const mediaPath = `./viewOnceMessage` + Math.floor(Math.random() * 1000) + fileExtension;
        var configs = {
            _0: viewOnceMessage,
            _1: mediaType,
            _2: mediaPath
        };

        await global.downloadMedia(configs._0, configs._1, configs._2);

        const sender = msg.key.participant || msg.key.remoteJid;

        let mediaMessage;
        if (configs._1 === "audio") {
            // Check if it's a voice note (PTT) or regular audio
            const isVoiceNote = viewOnceMessage?.audioMessage?.ptt || msg.quotedMessage?.audioMessage?.ptt;
            if (isVoiceNote) {
                mediaMessage = { 
                    audio: { url: configs._2 }, 
                    mimetype: 'audio/ogg; codecs=opus',
                    ptt: true,
                    caption: `_⏳ Voice Note Downloaded!_` 
                };
            } else {
                mediaMessage = { 
                    audio: { url: configs._2 }, 
                    mimetype: 'audio/mpeg',
                    caption: `_⏳ Audio Downloaded!_` 
                };
            }
        } else if (configs._1 === "video") {
            mediaMessage = { 
                video: { url: configs._2 }, 
                caption: `_⏳ Video Downloaded!_`,
                mimetype: 'video/mp4'
            };
        } else {
            mediaMessage = { 
                image: { url: configs._2 }, 
                caption: `_⏳ Image Downloaded!_` 
            };
        }
        
        await sock.sendMessage(sender, mediaMessage, { quoted: rawMessage.messages[0] });

        if (fs.existsSync(configs._2)) fs.unlinkSync(configs._2);
        return;
    } else {
        if (msg.key.fromMe) {
            return await sock.sendMessage(grupId, { text: "_Please reply to a view once message!_", edit: msg.key });
        } else {
            return await sock.sendMessage(grupId, { text: "_Please reply to a view once message!_"}, { quoted: rawMessage.messages[0] });
        }
    }
})