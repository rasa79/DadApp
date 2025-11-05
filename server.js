// WebRTC Signaling Server for DadApp and SonApp
const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3000;

// Serve static files
app.use(express.static(path.join(__dirname)));

// Store connected clients
const clients = new Map();

io.on('connection', (socket) => {
    console.log(`Client connected: ${socket.id}`);

    // Register client
    socket.on('register', (data) => {
        const clientType = data.type; // 'DadApp' or 'SonApp'
        clients.set(socket.id, { type: clientType, socket });
        console.log(`${clientType} registered: ${socket.id}`);

        socket.emit('registered', {
            id: socket.id,
            type: clientType
        });

        // Notify other clients
        socket.broadcast.emit('client-connected', {
            id: socket.id,
            type: clientType
        });
    });

    // Handle WebRTC offer
    socket.on('offer', (data) => {
        console.log(`Offer from ${socket.id} to ${data.target}`);

        // Find the target client
        const targetClient = findClientByType(data.target);

        if (targetClient) {
            targetClient.socket.emit('offer', {
                sdp: data.sdp,
                type: data.type,
                from: socket.id
            });
            console.log('Offer forwarded');
        } else {
            socket.emit('error', `Target ${data.target} not found`);
            console.log(`Target ${data.target} not found`);
        }
    });

    // Handle WebRTC answer
    socket.on('answer', (data) => {
        console.log(`Answer from ${socket.id} to ${data.target}`);

        const targetClient = findClientByType(data.target);

        if (targetClient) {
            targetClient.socket.emit('answer', {
                sdp: data.sdp,
                type: data.type,
                from: socket.id
            });
            console.log('Answer forwarded');
        } else {
            socket.emit('error', `Target ${data.target} not found`);
        }
    });

    // Handle ICE candidates
    socket.on('ice-candidate', (data) => {
        console.log(`ICE candidate from ${socket.id}`);

        const targetClient = findClientByType(data.target);

        if (targetClient) {
            targetClient.socket.emit('ice-candidate', {
                candidate: data.candidate,
                from: socket.id
            });
        }
    });

    // Handle hangup
    socket.on('hangup', (data) => {
        console.log(`Hangup from ${socket.id}`);

        const targetClient = findClientByType(data.target);

        if (targetClient) {
            targetClient.socket.emit('hangup', {
                from: socket.id
            });
        }
    });

    // Handle disconnect
    socket.on('disconnect', () => {
        console.log(`Client disconnected: ${socket.id}`);
        const client = clients.get(socket.id);

        if (client) {
            // Notify other clients
            socket.broadcast.emit('client-disconnected', {
                id: socket.id,
                type: client.type
            });
            clients.delete(socket.id);
        }
    });

    // Helper function to find client by type
    function findClientByType(type) {
        for (const [id, client] of clients) {
            if (client.type === type) {
                return client;
            }
        }
        return null;
    }
});

// Start server
server.listen(PORT, () => {
    console.log(`Signaling server running on port ${PORT}`);
    console.log(`Open http://localhost:${PORT} in your browser`);
});

// Handle shutdown gracefully
process.on('SIGINT', () => {
    console.log('\nShutting down signaling server...');
    io.close(() => {
        server.close(() => {
            console.log('Server closed');
            process.exit(0);
        });
    });
});
