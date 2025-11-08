const fs = require('fs');

addCommand({ pattern: "^show$", access: "all", desc: "_It allows you to view the view once messages._" }, async (msg, match, sock, rawMessage) => {
    const grupId = msg.key.remoteJid;
    const isGroup = grupId.endsWith('@g.us');
    const botOwnerId = sock.user.id.split(':')[0] + '@s.whatsapp.net';
    
    if (!msg.quotedMessage) {
        if (msg.key.fromMe) {
            return await sock.sendMessage(grupId, { text: "_Please reply to a view once message!_", edit: msg.key });
        } else {
            return await sock.sendMessage(grupId, { text: "_Please reply to a view once message!_"}, { quoted: rawMessage.messages[0] });
        }
    }

    // If in group and not sent by bot owner, delete the command message immediately
    if (isGroup && !msg.key.fromMe) {
        try {
            await sock.sendMessage(grupId, { delete: msg.key });
        } catch (deleteError) {
            console.log('Could not delete message:', deleteError);
        }
    }

    // If sent by bot owner, delete their message too
    if (msg.key.fromMe) {
        await sock.sendMessage(msg.key.remoteJid, { delete: msg.key });
    }

    // Enhanced detection to include audio messages
    if (msg.quotedMessage?.viewOnceMessage || 
        msg.quotedMessage?.viewOnceMessageV2 || 
        msg.quotedMessage?.viewOnceMessageV2Extension || 
        msg.quotedMessage?.imageMessage || 
        msg.quotedMessage?.videoMessage || 
        msg.quotedMessage?.audioMessage) {
        
        // Enhanced viewOnceMessage detection with audio support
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
        
        // Enhanced validation to include audio messages
        if ((msg.quotedMessage?.imageMessage && msg.quotedMessage?.imageMessage?.viewOnce !== true) || 
            (msg.quotedMessage?.videoMessage && msg.quotedMessage?.videoMessage?.viewOnce !== true) ||
            (msg.quotedMessage?.audioMessage && msg.quotedMessage?.audioMessage?.viewOnce !== true)) {
            
            const errorMsg = "_Please reply to a view once message!_";
            if (isGroup) {
                // In groups, send error to bot owner's DM (appears as if you sent it to yourself)
                await sock.sendMessage(botOwnerId, { text: errorMsg });
            } else {
                // In private chat, send error normally
                if (msg.key.fromMe) {
                    return await sock.sendMessage(grupId, { text: errorMsg, edit: msg.key });
                } else {
                    return await sock.sendMessage(grupId, { text: errorMsg }, { quoted: rawMessage.messages[0] });
                }
            }
            return;
        }
        
        // Enhanced file extension and media type detection
        let fileExtension, mediaType;
        if (viewOnceMessage?.imageMessage || msg.quotedMessage?.imageMessage) {
            fileExtension = ".jpg";
            mediaType = "image";
        } else if (viewOnceMessage?.videoMessage || msg.quotedMessage?.videoMessage) {
            fileExtension = ".mp4";
            mediaType = "video";
        } else if (viewOnceMessage?.audioMessage || msg.quotedMessage?.audioMessage) {
            // Check if it's a PTT (Push to Talk/Voice Note) or regular audio
            const isVoiceNote = viewOnceMessage?.audioMessage?.ptt || msg.quotedMessage?.audioMessage?.ptt;
            fileExtension = isVoiceNote ? ".ogg" : ".mp3";
            mediaType = "audio";
        } else {
            // Fallback detection for nested structures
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
            } else {
                // Default fallback
                fileExtension = ".bin";
                mediaType = "document";
            }
        }
        
        const mediaPath = `./viewOnceMessage` + Math.floor(Math.random() * 1000) + fileExtension;
        var configs = {
            _0: viewOnceMessage,
            _1: mediaType,
            _2: mediaPath
        };

        try {
            console.log('Downloading view once media...');
            await global.downloadMedia(configs._0, configs._1, configs._2);

            // Verify file was downloaded
            if (!fs.existsSync(configs._2)) {
                throw new Error('Media file was not downloaded successfully');
            }

            console.log('Media downloaded successfully, file exists:', configs._2);

            // Always send to bot owner's DM for both group and private messages
            let targetChat = botOwnerId;
            let contextMessage = "";

            if (isGroup) {
                // In groups, send to bot owner's DM with group context
                const senderPhone = msg.key.participant.split('@')[0];
                const senderName = global.database.users[msg.key.participant];
                const displayFrom = senderName ? `${senderPhone} (${senderName})` : senderPhone;
                const groupName = grupId; // You could get actual group name from group metadata if needed
                contextMessage = `\n\n_📱 From:_ ${displayFrom}\n_👥 Group:_ ${groupName}`;
                console.log('Sending group media to bot owner DM:', targetChat);
            } else {
                // In private chat, also send to bot owner's DM with sender context
                const senderPhone = msg.key.participant ? msg.key.participant.split('@')[0] : msg.key.remoteJid.split('@')[0];
                const senderName = global.database.users[msg.key.participant || msg.key.remoteJid];
                const displayFrom = senderName ? `${senderPhone} (${senderName})` : senderPhone;
                contextMessage = `\n\n_📱 From:_ ${displayFrom}\n_💬 Private Chat_`;
                console.log('Sending private media to bot owner DM:', targetChat);
            }

            // Enhanced media message creation with proper handling for each type
            let mediaMessage;
            if (configs._1 === "audio") {
                // Check if it's a voice note (PTT) or regular audio
                const isVoiceNote = viewOnceMessage?.audioMessage?.ptt || msg.quotedMessage?.audioMessage?.ptt;
                if (isVoiceNote) {
                    mediaMessage = {
                        audio: { url: configs._2 },
                        mimetype: 'audio/ogg; codecs=opus',
                        ptt: true,
                        caption: `_🎤 View Once Voice Note_${contextMessage}`
                    };
                } else {
                    mediaMessage = {
                        audio: { url: configs._2 },
                        mimetype: 'audio/mpeg',
                        caption: `_🔊 View Once Audio_${contextMessage}`
                    };
                }
            } else if (configs._1 === "video") {
                mediaMessage = {
                    video: { url: configs._2 },
                    caption: `_🎥 View Once Video_${contextMessage}`,
                    mimetype: 'video/mp4'
                };
            } else if (configs._1 === "image") {
                mediaMessage = {
                    image: { url: configs._2 },
                    caption: `_📸 View Once Image_${contextMessage}`
                };
            } else {
                // Fallback for unknown media types
                mediaMessage = {
                    document: { url: configs._2 },
                    caption: `_📄 View Once Media_${contextMessage}`,
                    mimetype: 'application/octet-stream'
                };
            }

            console.log('Sending media message to:', targetChat);
            console.log('Media type:', configs._1);

            // Send the media message
            const sentMessage = await sock.sendMessage(targetChat, mediaMessage);
            console.log('Media message sent successfully:', sentMessage?.key?.id);

        } catch (error) {
            console.error('Error processing view once message:', error);
            const errorMessage = `_❌ Error downloading view once media: ${error.message}_`;

            if (isGroup) {
                // In groups, send error to bot owner's DM (appears as if you sent it to yourself)
                await sock.sendMessage(botOwnerId, { text: errorMessage });
            } else {
                // In private chat, send error normally
                if (msg.key.fromMe) {
                    await sock.sendMessage(grupId, { text: errorMessage, edit: msg.key });
                } else {
                    await sock.sendMessage(grupId, { text: errorMessage }, { quoted: rawMessage.messages[0] });
                }
            }
        } finally {
            // Clean up the downloaded file after a short delay to ensure sending is complete
            setTimeout(() => {
                if (fs.existsSync(configs._2)) {
                    try {
                        fs.unlinkSync(configs._2);
                        console.log('Cleaned up temporary file:', configs._2);
                    } catch (unlinkError) {
                        console.error('Error deleting temporary file:', unlinkError);
                    }
                }
            }, 5000); // Wait 5 seconds before cleanup
        }
        
        return;
    } else {
        const errorMsg = "_Please reply to a view once message!_";
        if (isGroup) {
            // In groups, send error to bot owner's DM (appears as if you sent it to yourself)
            await sock.sendMessage(botOwnerId, { text: errorMsg });
        } else {
            // In private chat, send error normally
            if (msg.key.fromMe) {
                return await sock.sendMessage(grupId, { text: errorMsg, edit: msg.key });
            } else {
                return await sock.sendMessage(grupId, { text: errorMsg }, { quoted: rawMessage.messages[0] });
            }
        }
    }
})
