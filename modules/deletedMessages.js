const fs = require('fs');

// Store messages temporarily to detect deletions
global.messageStore = global.messageStore || new Map();

// Listen for new messages and store them
addCommand({ pattern: "onMessage", access: "all", desc: "_Monitors messages for deletion detection._" }, async (msg, match, sock, rawMessage) => {
    // Check if monitoring is enabled
    if (!global.database.deleteMonitoring) return;
    
    // Only store messages from private chats (not groups and not from bot)
    if (!msg.key.remoteJid.endsWith('@g.us') && !msg.key.fromMe) {
        const messageId = msg.key.id;
        const chatId = msg.key.remoteJid;
        
        // Get message content
        let messageContent = "";
        if (msg.message?.conversation) {
            messageContent = msg.message.conversation;
        } else if (msg.message?.extendedTextMessage?.text) {
            messageContent = msg.message.extendedTextMessage.text;
        } else if (msg.message?.imageMessage) {
            messageContent = msg.message.imageMessage.caption || "[Image]";
        } else if (msg.message?.videoMessage) {
            messageContent = msg.message.videoMessage.caption || "[Video]";
        } else if (msg.message?.audioMessage) {
            messageContent = msg.message.audioMessage.ptt ? "[Voice Note]" : "[Audio]";
        } else if (msg.message?.documentMessage) {
            messageContent = `[Document: ${msg.message.documentMessage.fileName || "Unknown"}]`;
        } else if (msg.message?.stickerMessage) {
            messageContent = "[Sticker]";
        } else {
            messageContent = "[Unknown Message Type]";
        }
        
        // Get sender info
        const senderPhone = chatId.split('@')[0];
        const senderName = global.database.users[chatId];
        const displayFrom = senderName ? `${senderPhone} (${senderName})` : senderPhone;
        
        // Store message with timestamp
        global.messageStore.set(messageId, {
            chatId: chatId,
            senderName: displayFrom,
            content: messageContent,
            message: msg.message,
            timestamp: Date.now(),
            key: msg.key
        });
        
        // Clean old messages (keep only last 500 messages to prevent memory issues)
        if (global.messageStore.size > 500) {
            const entries = Array.from(global.messageStore.entries());
            const toDelete = entries.slice(0, entries.length - 500);
            toDelete.forEach(([key]) => global.messageStore.delete(key));
        }
    }
    
    // Check if this is a protocol message (deletion)
    if (msg.message?.protocolMessage?.type === 0) { // REVOKE type
        const deletedMessageId = msg.message.protocolMessage.key.id;
        const chatId = msg.key.remoteJid;
        
        // Check if we have the deleted message stored
        if (global.messageStore.has(deletedMessageId)) {
            const deletedMessage = global.messageStore.get(deletedMessageId);
            
            // Only process if it's from a private chat (not groups)
            if (!chatId.endsWith('@g.us')) {
                const botOwnerId = sock.user.id.split(':')[0] + '@s.whatsapp.net';
                
                // Create notification message
                const notificationText = `🗑️ *Deleted Message Alert*\n\n` +
                                       `📱 *From:* ${deletedMessage.senderName}\n` +
                                       `💬 *Message:* ${deletedMessage.content}\n` +
                                       `🕐 *Sent:* ${new Date(deletedMessage.timestamp).toLocaleString()}\n` +
                                       `🗑️ *Deleted:* ${new Date().toLocaleString()}\n` +
                                       `💭 *Chat:* ${deletedMessage.senderName}`;
                
                try {
                    // Send notification to bot owner
                    await sock.sendMessage(botOwnerId, { text: notificationText });
                    
                    // If the deleted message contained media, try to download and forward it
                    if (deletedMessage.message) {
                        if (deletedMessage.message.imageMessage) {
                            try {
                                const mediaPath = `./deleted_image_${Date.now()}.jpg`;
                                await global.downloadMedia(deletedMessage.message.imageMessage, "image", mediaPath);
                                await sock.sendMessage(botOwnerId, {
                                    image: { url: mediaPath },
                                    caption: `📸 *Deleted Image*\n\n${deletedMessage.content ? `Caption: ${deletedMessage.content}\n\n` : ""}From: ${deletedMessage.senderName}`
                                });
                                if (fs.existsSync(mediaPath)) fs.unlinkSync(mediaPath);
                            } catch (err) {
                                console.log("Could not download deleted image:", err);
                            }
                        } else if (deletedMessage.message.videoMessage) {
                            try {
                                const mediaPath = `./deleted_video_${Date.now()}.mp4`;
                                await global.downloadMedia(deletedMessage.message.videoMessage, "video", mediaPath);
                                await sock.sendMessage(botOwnerId, {
                                    video: { url: mediaPath },
                                    caption: `🎥 *Deleted Video*\n\n${deletedMessage.content ? `Caption: ${deletedMessage.content}\n\n` : ""}From: ${deletedMessage.senderName}`
                                });
                                if (fs.existsSync(mediaPath)) fs.unlinkSync(mediaPath);
                            } catch (err) {
                                console.log("Could not download deleted video:", err);
                            }
                        } else if (deletedMessage.message.audioMessage) {
                            try {
                                const mediaPath = `./deleted_audio_${Date.now()}.${deletedMessage.message.audioMessage.ptt ? 'ogg' : 'mp3'}`;
                                await global.downloadMedia(deletedMessage.message.audioMessage, "audio", mediaPath);
                                await sock.sendMessage(botOwnerId, {
                                    audio: { url: mediaPath },
                                    ptt: deletedMessage.message.audioMessage.ptt || false,
                                    caption: `🎵 *Deleted ${deletedMessage.message.audioMessage.ptt ? 'Voice Note' : 'Audio'}*\n\nFrom: ${deletedMessage.senderName}`
                                });
                                if (fs.existsSync(mediaPath)) fs.unlinkSync(mediaPath);
                            } catch (err) {
                                console.log("Could not download deleted audio:", err);
                            }
                        }
                    }
                } catch (error) {
                    console.error('Error processing deleted message:', error);
                }
                
                // Remove the message from store after processing
                global.messageStore.delete(deletedMessageId);
            }
        }
    }
});

// Command to toggle deleted message monitoring
addCommand({ pattern: "^deletemon ?(on|off)?$", access: "sudo", desc: "_Toggle deleted message monitoring on/off._" }, async (msg, match, sock, rawMessage) => {
    const action = match[1];
    
    if (!action) {
        const status = global.database.deleteMonitoring || false;
        return await sock.sendMessage(msg.key.remoteJid, { 
            text: `_Deleted message monitoring is currently_ *${status ? 'ON' : 'OFF'}*\n\n_Use_ \`${global.handlers[0]}deletemon on\` _or_ \`${global.handlers[0]}deletemon off\` _to toggle._`,
            edit: msg.key 
        });
    }
    
    if (action === "on") {
        global.database.deleteMonitoring = true;
        await sock.sendMessage(msg.key.remoteJid, { 
            text: "_✅ Deleted message monitoring is now_ *ON*\n\n_You will receive notifications when someone deletes messages in private chats._",
            edit: msg.key 
        });
    } else if (action === "off") {
        global.database.deleteMonitoring = false;
        await sock.sendMessage(msg.key.remoteJid, { 
            text: "_❌ Deleted message monitoring is now_ *OFF*\n\n_You will no longer receive deletion notifications._",
            edit: msg.key 
        });
    }
});

// Command to clear message store
addCommand({ pattern: "^clearmsgstore$", access: "sudo", desc: "_Clear the message store cache._" }, async (msg, match, sock, rawMessage) => {
    const storeSize = global.messageStore ? global.messageStore.size : 0;
    global.messageStore = new Map();
    
    await sock.sendMessage(msg.key.remoteJid, { 
        text: `_🗑️ Message store cleared!_\n\n_Removed ${storeSize} stored messages from memory._`,
        edit: msg.key 
    });
});

// Command to check message store status
addCommand({ pattern: "^msgstore$", access: "sudo", desc: "_Check message store status._" }, async (msg, match, sock, rawMessage) => {
    const storeSize = global.messageStore ? global.messageStore.size : 0;
    const monitoringStatus = global.database.deleteMonitoring || false;
    
    await sock.sendMessage(msg.key.remoteJid, { 
        text: `_📊 *Message Store Status*_\n\n` +
              `📝 *Stored Messages:* ${storeSize}\n` +
              `🔍 *Monitoring:* ${monitoringStatus ? 'ON' : 'OFF'}\n` +
              `💾 *Memory Usage:* ~${Math.round(storeSize * 0.5)}KB\n\n` +
              `_Use_ \`${global.handlers[0]}deletemon on/off\` _to toggle monitoring._`,
        edit: msg.key 
    });
});
