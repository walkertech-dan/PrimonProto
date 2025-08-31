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

    // Check for view once messages
    if (msg.quotedMessage?.viewOnceMessage || msg.quotedMessage?.viewOnceMessageV2 || msg.quotedMessage?.viewOnceMessageV2Extension || 
        (msg.quotedMessage?.imageMessage && msg.quotedMessage?.imageMessage?.viewOnce) ||
        (msg.quotedMessage?.videoMessage && msg.quotedMessage?.videoMessage?.viewOnce) ||
        (msg.quotedMessage?.audioMessage && msg.quotedMessage?.audioMessage?.viewOnce)) {
        
        // Extract the actual media message from different view once message types
        var viewOnceMessage = msg.quotedMessage?.viewOnceMessage?.message?.imageMessage || 
                             msg.quotedMessage?.viewOnceMessage?.message?.videoMessage || 
                             msg.quotedMessage?.viewOnceMessage?.message?.audioMessage ||
                             msg.quotedMessage?.viewOnceMessageV2?.message?.imageMessage || 
                             msg.quotedMessage?.viewOnceMessageV2?.message?.videoMessage || 
                             msg.quotedMessage?.viewOnceMessageV2?.message?.audioMessage ||
                             msg.quotedMessage?.viewOnceMessageV2Extension?.message?.imageMessage || 
                             msg.quotedMessage?.viewOnceMessageV2Extension?.message?.videoMessage || 
                             msg.quotedMessage?.viewOnceMessageV2Extension?.message?.audioMessage ||
                             (msg.quotedMessage?.imageMessage?.viewOnce ? msg.quotedMessage?.imageMessage : null) ||
                             (msg.quotedMessage?.videoMessage?.viewOnce ? msg.quotedMessage?.videoMessage : null) ||
                             (msg.quotedMessage?.audioMessage?.viewOnce ? msg.quotedMessage?.audioMessage : null);

        if (!viewOnceMessage) {
            if (msg.key.fromMe) {
                return await sock.sendMessage(grupId, { text: "_Please reply to a view once message!_", edit: msg.key });
            } else {
                return await sock.sendMessage(grupId, { text: "_Please reply to a view once message!_"}, { quoted: rawMessage.messages[0] });
            }
        }

        // Determine media type and file extension
        let mediaType, fileExtension;
        if (viewOnceMessage.mimetype || msg.quotedMessage?.imageMessage) {
            if (viewOnceMessage.mimetype?.startsWith('image/') || msg.quotedMessage?.imageMessage) {
                mediaType = "image";
                fileExtension = ".png";
            } else if (viewOnceMessage.mimetype?.startsWith('video/') || msg.quotedMessage?.videoMessage) {
                mediaType = "video";
                fileExtension = ".mp4";
            } else if (viewOnceMessage.mimetype?.startsWith('audio/') || msg.quotedMessage?.audioMessage) {
                mediaType = "audio";
                fileExtension = ".mp3";
            }
        } else {
            // Fallback detection based on message structure
            if (msg.quotedMessage?.imageMessage || viewOnceMessage.url || viewOnceMessage.directPath) {
                mediaType = "image";
                fileExtension = ".png";
            } else if (msg.quotedMessage?.videoMessage) {
                mediaType = "video";
                fileExtension = ".mp4";
            } else if (msg.quotedMessage?.audioMessage) {
                mediaType = "audio";
                fileExtension = ".mp3";
            }
        }

        if (!mediaType) {
            if (msg.key.fromMe) {
                return await sock.sendMessage(grupId, { text: "_Unsupported media type!_", edit: msg.key });
            } else {
                return await sock.sendMessage(grupId, { text: "_Unsupported media type!_"}, { quoted: rawMessage.messages[0] });
            }
        }

        const mediaPath = `./viewOnceMessage` + Math.floor(Math.random() * 1000) + fileExtension;
        var configs = {
            _0: viewOnceMessage,
            _1: mediaType,
            _2: mediaPath
        };

        try {
            await global.downloadMedia(configs._0, configs._1, configs._2);

            const sender = msg.key.participant || msg.key.remoteJid;

            let mediaMessage;
            if (mediaType === "audio") {
                mediaMessage = { 
                    audio: { url: configs._2 }, 
                    mimetype: 'audio/mp3',
                    caption: `_⏳ Downloaded View Once Audio!_` 
                };
            } else {
                mediaMessage = { 
                    [configs._1]: { url: configs._2 }, 
                    caption: `_⏳ Downloaded View Once ${mediaType.charAt(0).toUpperCase() + mediaType.slice(1)}!_` 
                };
            }
            
            await sock.sendMessage(sender, mediaMessage, { quoted: rawMessage.messages[0] });

            if (fs.existsSync(configs._2)) fs.unlinkSync(configs._2);
        } catch (error) {
            console.error('Error downloading media:', error);
            if (msg.key.fromMe) {
                return await sock.sendMessage(grupId, { text: "_Failed to download media!_", edit: msg.key });
            } else {
                return await sock.sendMessage(grupId, { text: "_Failed to download media!_"}, { quoted: rawMessage.messages[0] });
            }
        }
        return;
    } else {
        if (msg.key.fromMe) {
            return await sock.sendMessage(grupId, { text: "_Please reply to a view once message!_", edit: msg.key });
        } else {
            return await sock.sendMessage(grupId, { text: "_Please reply to a view once message!_"}, { quoted: rawMessage.messages[0] });
        }
    }
})