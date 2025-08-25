const { exec } = require('child_process');
const fs = require('fs');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('@ffmpeg-installer/ffmpeg').path;
ffmpeg.setFfmpegPath(ffmpegPath);

// A helper function to run shell commands
function runCommand(command) {
    return new Promise((resolve, reject) => {
        exec(command, (error, stdout, stderr) => {
            if (error) {
                console.error(`exec error: ${error}`);
                return reject(error);
            }
            resolve(stdout);
        });
    });
}

addCommand({ pattern: "^video ?(.*)", access: "all", desc: "Download video from YouTube.", usage: `${global.handlers[0]}video <query || url>` }, async (msg, match, sock, rawMessage) => {
    const query = match[1];
    if (!query) {
        const reply = "_❌ Please provide a video to search for._";
        return msg.key.fromMe ? sock.sendMessage(msg.key.remoteJid, { text: reply, edit: msg.key }) : sock.sendMessage(msg.key.remoteJid, { text: reply }, { quoted: rawMessage.messages[0] });
    }

    let publicMessage;
    if (msg.key.fromMe) {
        await sock.sendMessage(msg.key.remoteJid, { text: "_⏳ Searching and Downloading..._", edit: msg.key });
    } else {
        publicMessage = await sock.sendMessage(msg.key.remoteJid, { text: "_⏳ Searching and Downloading..._" }, { quoted: rawMessage.messages[0] });
    }
    
    const editKey = msg.key.fromMe ? msg.key : publicMessage.key;

    try {
        const mediaPath = `src/video_${Date.now()}.mp4`;
        const mp4Path = `src/video_converted_${Date.now()}.mp4`;
        
        // Use yt-dlp to search and download the best quality video/audio format
        const downloadCommand = `yt-dlp -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best" --output "${mediaPath}" "ytsearch1:${query}"`;

        await runCommand(downloadCommand);

        if (!fs.existsSync(mediaPath)) {
            throw new Error('Video download failed, file not found.');
        }

        await sock.sendMessage(msg.key.remoteJid, { text: '_🔄 Converting video..._', edit: editKey });

        await convertToMp4(mediaPath, mp4Path);

        const videoDetailsRaw = await runCommand(`yt-dlp --print-json "ytsearch1:${query}"`);
        const videoDetails = JSON.parse(videoDetailsRaw);
        const caption = `${videoDetails.uploader} - ${videoDetails.title}`;

        if (msg.key.fromMe) {
            await sock.sendMessage(msg.key.remoteJid, { delete: msg.key });
        } else {
            await sock.sendMessage(msg.key.remoteJid, { delete: publicMessage.key });
        }
        
        await sock.sendMessage(msg.key.remoteJid, { video: { url: mp4Path }, caption: caption }, { quoted: rawMessage.messages[0] });

        [mediaPath, mp4Path].forEach(file => {
            if (fs.existsSync(file)) fs.unlinkSync(file);
        });

    } catch (error) {
        console.error("YouTube video download error:", error);
        const reply = "_❌ An error occurred during the download. Please try again._";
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
        const audioFilePath = `src/music_${Date.now()}.mp3`;
        const oggFilePath = `src/music_${Date.now()}.ogg`;
        
        // Use yt-dlp to download the best quality audio
        const downloadCommand = `yt-dlp -f bestaudio -x --audio-format mp3 --output "${audioFilePath}" "ytsearch1:${query}"`;
        
        await runCommand(downloadCommand);

        if (!fs.existsSync(audioFilePath)) {
            throw new Error('Audio download failed, file not found.');
        }
        
        await sock.sendMessage(msg.key.remoteJid, { text: '_🔄 Converting audio..._', edit: editKey });

        await convertToOgg(audioFilePath, oggFilePath);

        if (msg.key.fromMe) {
            await sock.sendMessage(msg.key.remoteJid, { delete: msg.key });
        } else if (publicMessage) {
            await sock.sendMessage(msg.key.remoteJid, { delete: publicMessage.key });
        }
        
        await sock.sendMessage(msg.key.remoteJid, { audio: { url: oggFilePath }, mimetype: 'audio/mp4' }, { quoted: rawMessage.messages[0] });

        [audioFilePath, oggFilePath].forEach(file => {
            if (fs.existsSync(file)) fs.unlinkSync(file);
        });
        
    } catch (error) {
        console.error("YouTube music download error:", error);
        const reply = "_❌ An error occurred during the download. Please try again._";
        await sock.sendMessage(msg.key.remoteJid, { text: reply, edit: editKey });
    }
});

async function convertToOgg(file, output) {
    return new Promise((resolve, reject) => {
        ffmpeg(file)
            .outputOptions('-acodec', 'libopus', '-vbr', 'on')
            .audioBitrate('128k')
            .output(output)
            .on('end', resolve)
            .on('error', reject)
            .run();
    });
}

async function convertToMp4(file, output) {
    return new Promise((resolve, reject) => {
        ffmpeg(file)
            .videoCodec('libx264')
            .audioCodec('aac')
            .outputOptions('-preset', 'fast', '-crf', '28')
            .output(output)
            .on('end', resolve)
            .on('error', reject)
            .run();
    });
}