const http = require("http");
// Global variable to store QR code URL
let currentQrCodeUrl = null;

// Function to set the QR code URL from main.js
const setQrCodeUrl = (url) => {
    currentQrCodeUrl = url;
    console.log("QR code URL updated on web server:", url);
};

// Simple web server with QR code display
const server = http.createServer((req, res) => {
    res.writeHead(200, { "Content-Type": "text/html" });

    if (currentQrCodeUrl) {
        // Show QR code if available
        res.end(`
            <h1>WhatsApp Bot QR Code</h1>
            <p>Scan this QR code with your WhatsApp to connect:</p>
            <img src="${currentQrCodeUrl}" alt="WhatsApp QR Code" style="width:300px;height:300px;">
            <p><small>QR code will expire after scanning. Refresh if needed.</small></p>
        `);
    } else {
        // No QR code available yet
        res.end(`
            <h1>WhatsApp Bot</h1>
            <p>Bot is starting up. QR code will appear here when ready.</p>
            <p>If it doesn't appear, check Heroku logs or refresh this page.</p>
            <script>setTimeout(() => location.reload(), 5000);</script>
        `);
    }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

// Export the server and setQrCodeUrl function for main.js
module.exports = { server, setQrCodeUrl };
