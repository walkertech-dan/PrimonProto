const ytdl = require("@distube/ytdl-core");
const fs = require('fs');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;
ffmpeg.setFfmpegPath(ffmpegPath);

addCommand({ pattern: "^video ?(.*)", access: "all", desc: "Download video from YouTube.", usage: `${global.handlers[0]}video <query || url>` }, async (msg, match, sock, rawMessage) => {
    const query = match[1];
    if (!query) {
        const reply = "_❌ Please provide a video to search for._";
        return msg.key.fromMe ? sock.sendMessage(msg.key.remoteJid, { text: reply, edit: msg.key }) : sock.sendMessage(msg.key.remoteJid, { text: reply }, { quoted: rawMessage.messages[0] });
    }

    let publicMessage;
    if (msg.key.fromMe) {
        await sock.sendMessage(msg.key.remoteJid, { text: "_⏳ Video Downloading.._", edit: msg.key });
    } else {
        publicMessage = await sock.sendMessage(msg.key.remoteJid, { text: "_⏳ Video Downloading.._" }, { quoted: rawMessage.messages[0] });
    }
    const editKey = msg.key.fromMe ? msg.key : publicMessage.key;

    try {
        let videoId;
        if (ytdl.validateURL(query)) {
            videoId = ytdl.getVideoID(query);
        } else {
            const ytVideo = await import('libmuse');
            const searchResults = await ytVideo.search(query, 'video');
            if (!searchResults || searchResults.results.length === 0) {
                throw new Error("No video results found.");
            }
            videoId = searchResults.results[0].videoId;
        }

        const info = await ytdl.getInfo(videoId);
        const format = ytdl.chooseFormat(info.formats, { quality: 'highest', filter: 'audioandvideo' });
        
        const mediaPath = `src/video_${Date.now()}.mp4`;
        const writeStream = fs.createWriteStream(mediaPath);

        ytdl(videoId, { format: format }).pipe(writeStream);

        await new Promise((resolve, reject) => {
            writeStream.on('finish', resolve);
            writeStream.on('error', reject);
        });

        const caption = `${info.videoDetails.author.name} - ${info.videoDetails.title}`;

        if (msg.key.fromMe) {
            await sock.sendMessage(msg.key.remoteJid, { delete: msg.key });
        } else if (publicMessage) {
            await sock.sendMessage(msg.key.remoteJid, { delete: publicMessage.key });
        }

        await sock.sendMessage(msg.key.remoteJid, { video: { url: mediaPath }, caption: caption }, { quoted: rawMessage.messages[0] });

        if (fs.existsSync(mediaPath)) fs.unlinkSync(mediaPath);

    } catch (error) {
        console.error("YouTube video error:", error);
        const reply = "_❌ An error occurred. The video might be age-restricted or unavailable._";
        await sock.sendMessage(msg.key.remoteJid, { text: reply, edit: editKey });
    }
});

addCommand({ pattern: "^music ?(.*)", access: "all", desc: "Download music from YouTube.", usage: `${global.handlers[0]}music <query || url>` }, async (msg, match, sock, rawMessage) => {
    const query = match[1];
    if (!query) {
        const reply = "_❌ Please provide a song to search for._";
        return msg.key.fromMe ? sock.sendMessage(msg.key.remoteJid, { text: reply, edit: msg.key }) : sock.sendMessage(msg.key.remoteJid, { text: reply }, { quoted: rawMessage.messages[0] });
    }

    let publicMessage;
    if (msg.key.fromMe) {
        await sock.sendMessage(msg.key.remoteJid, { text: "_⏳ Music Downloading.._", edit: msg.key });
    } else {
        publicMessage = await sock.sendMessage(msg.key.remoteJid, { text: "_⏳ Music Downloading.._" }, { quoted: rawMessage.messages[0] });
    }
    const editKey = msg.key.fromMe ? msg.key : publicMessage.key;

    try {
        let videoId;
        if (ytdl.validateURL(query)) {
            videoId = ytdl.getVideoID(query);
        } else {
            const ytMusic = await import('libmuse');
            const searchResults = await ytMusic.search(query, 'song');
            if (!searchResults || searchResults.results.length === 0) {
                throw new Error("No music results found.");
            }
            videoId = searchResults.results[0].videoId;
        }

        const audioFilePath = `src/music_${Date.now()}.mp3`;
        const writeStream = fs.createWriteStream(audioFilePath);
        
        ytdl(videoId, { quality: 'highestaudio', filter: 'audioonly' }).pipe(writeStream);
        
        await new Promise((resolve, reject) => {
            writeStream.on('finish', resolve);
            writeStream.on('error', reject);
        });

        if (msg.key.fromMe) {
            await sock.sendMessage(msg.key.remoteJid, { delete: msg.key });
        } else if (publicMessage) {
            await sock.sendMessage(msg.key.remoteJid, { delete: publicMessage.key });
        }

        await sock.sendMessage(msg.key.remoteJid, { audio: { url: audioFilePath }, mimetype: 'audio/mp4' }, { quoted: rawMessage.messages[0] });

        if (fs.existsSync(audioFilePath)) fs.unlinkSync(audioFilePath);

    } catch (error) {
        console.error("YouTube music error:", error);
        const reply = "_❌ An error occurred. The music might be unavailable._";
        await sock.sendMessage(msg.key.remoteJid, { text: reply, edit: editKey });
    }
});