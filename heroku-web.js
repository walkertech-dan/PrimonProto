const http = require('http');
const fs = require('fs');
const path = require('path');

// Global variables to store QR code data
let qrCode = '';
let connectionStatus = 'Waiting for QR Code...';
let lastUpdated = new Date().toISOString();
let sessionActive = false;

// Create a simple HTTP server to satisfy Heroku and display QR code
const server = http.createServer((req, res) => {
    if (req.url === '/') {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/html');
        const html = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>WhatsApp Bot QR Code</title>
            <style>
                body { font-family: Arial, sans-serif; margin: 0; padding: 20px; text-align: center; background-color: #f5f5f5; }
                .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 20px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
                .qr-container { margin: 20px 0; }
                .status { padding: 10px; border-radius: 5px; margin: 10px 0; }
                .waiting { background-color: #fff3cd; border: 1px solid #ffeeba; }
                .connected { background-color: #d4edda; border: 1px solid #c3e6cb; }
                .error { background-color: #f8d7da; border: 1px solid #f5c6cb; }
                .refresh-btn { background-color: #007bff; color: white; border: none; padding: 10px 15px; border-radius: 5px; cursor: pointer; }
                .timestamp { font-size: 12px; color: #6c757d; margin-top: 20px; }
            </style>
            <script>
                function refreshPage() {
                    location.reload();
                }
                
                // Auto refresh every 30 seconds when waiting for QR
                ${!sessionActive ? 'setTimeout(refreshPage, 30000);' : ''}
            </script>
        </head>
        <body>
            <div class="container">
                <h1>WhatsApp Bot</h1>
                <div class="status ${sessionActive ? 'connected' : 'waiting'}">
                    <strong>Status:</strong> ${connectionStatus}
                </div>
                
                ${qrCode ? `<div class="qr-container">${qrCode}</div>` : '<p>Waiting for QR code to be generated...</p>'}
                
                <button class="refresh-btn" onclick="refreshPage()">Refresh</button>
                
                <div class="timestamp">
                    <p>Last updated: ${lastUpdated}</p>
                </div>
            </div>
        </body>
        </html>
        `;
        res.end(html);
    } else {
        res.statusCode = 404;
        res.end('Not Found');
    }
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}. Access the QR code at http://localhost:${PORT}`);
    if (process.env.PORT) {
        console.log(`On Heroku, access the QR code at your app URL: https://your-app-name.herokuapp.com`);
    }
});

// Function to update QR code that will be called from main.js
function updateQR(qrCodeData) {
    qrCode = qrCodeData;
    connectionStatus = 'Scan this QR code with your WhatsApp app';
    lastUpdated = new Date().toISOString();
    console.log('QR code updated. Access it from the web interface.');
}

// Function to update connection status
function updateConnectionStatus(status, isConnected = false) {
    connectionStatus = status;
    sessionActive = isConnected;
    lastUpdated = new Date().toISOString();
    console.log(`Connection status updated: ${status}`);
}

// Export the server and update functions for use in main.js
module.exports = {
    server,
    updateQR,
    updateConnectionStatus
};