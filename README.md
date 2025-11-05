# DadApp

WebRTC-based communication application for real-time video, audio, and text chat with SonApp.

## Features

- Real-time video and audio communication using WebRTC
- Text messaging via WebRTC data channels
- Simple and intuitive user interface
- Socket.IO-based signaling server
- Support for peer-to-peer connections with STUN servers

## Project Structure

```
DadApp/
├── index.html          # Main HTML interface for DadApp
├── client.js           # Client-side WebRTC logic
├── server.js           # Signaling server using Socket.IO
├── package.json        # Node.js dependencies
└── README.md           # This file
```

## Installation

1. Install Node.js dependencies:
```bash
npm install
```

## Usage

1. Start the signaling server:
```bash
npm start
```

2. Open your browser and navigate to:
```
http://localhost:3000
```

3. For testing with SonApp:
   - Open the DadApp in one browser/tab
   - Open the SonApp in another browser/tab
   - Click "Connect to Signaling Server" in both apps
   - Click "Call SonApp" from DadApp (or "Call DadApp" from SonApp)
   - Allow camera and microphone permissions when prompted

## How It Works

### WebRTC Connection Flow

1. Both DadApp and SonApp connect to the signaling server via Socket.IO
2. One peer initiates a call by creating an offer
3. The offer is sent through the signaling server to the other peer
4. The receiving peer creates an answer and sends it back
5. ICE candidates are exchanged to establish the best connection path
6. Once connected, video, audio, and data flow directly between peers

### Signaling Server

The signaling server (`server.js`) facilitates the initial connection setup:
- Handles WebRTC offer/answer exchange
- Forwards ICE candidates between peers
- Manages client connections and disconnections
- Routes messages between DadApp and SonApp

### Client Application

The client-side code (`client.js`) handles:
- WebRTC peer connection management
- Local media stream capture (video/audio)
- Remote media stream rendering
- Data channel for text messaging
- Connection state management

## Troubleshooting

### Camera/Microphone Not Working
- Ensure you've granted browser permissions for camera and microphone
- Check that no other application is using your camera
- Try refreshing the page and allowing permissions again

### Connection Fails
- Ensure both clients are connected to the same signaling server
- Check browser console for error messages
- Verify that WebRTC is supported in your browser
- Check your firewall settings

### No Video/Audio
- Verify that both peers have allowed media permissions
- Check the browser console for WebRTC errors
- Ensure your network allows UDP traffic for WebRTC

## Browser Requirements

- Chrome/Edge 70+
- Firefox 65+
- Safari 12.1+
- Opera 60+

All browsers must support WebRTC and getUserMedia APIs.

## Network Requirements

- The app uses Google's public STUN servers for NAT traversal
- For networks behind strict firewalls, you may need to configure TURN servers
- WebRTC typically requires UDP connectivity

## Development

For development with auto-reload:
```bash
npm run dev
```

## Security Note

This is a basic implementation suitable for development and testing. For production use, consider:
- Adding authentication and authorization
- Using HTTPS/WSS for secure connections
- Implementing TURN servers for better connectivity
- Adding rate limiting and abuse prevention
- Validating and sanitizing all inputs