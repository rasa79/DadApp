// DadApp WebRTC Client
let socket;
let peerConnection;
let localStream;
let dataChannel;

const config = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
    ]
};

// DOM elements
const connectBtn = document.getElementById('connectBtn');
const callBtn = document.getElementById('callBtn');
const hangupBtn = document.getElementById('hangupBtn');
const localVideo = document.getElementById('localVideo');
const remoteVideo = document.getElementById('remoteVideo');
const statusDiv = document.getElementById('status');
const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');

// Event listeners
connectBtn.addEventListener('click', connectToSignalingServer);
callBtn.addEventListener('click', initiateCall);
hangupBtn.addEventListener('click', hangUp);
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});

function updateStatus(message, type = 'disconnected') {
    statusDiv.textContent = `Status: ${message}`;
    statusDiv.className = `status ${type}`;
}

function addMessage(text, type = 'system') {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${type}`;
    msgDiv.textContent = text;
    messagesDiv.appendChild(msgDiv);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

async function connectToSignalingServer() {
    try {
        updateStatus('Connecting to signaling server...', 'connecting');

        // Connect to signaling server (default localhost:3000)
        socket = io('http://localhost:3000');

        socket.on('connect', () => {
            console.log('Connected to signaling server');

            // Register as DadApp
            socket.emit('register', { type: 'DadApp' });

            updateStatus('Connected to signaling server', 'connected');
            connectBtn.disabled = true;
            callBtn.disabled = false;
            addMessage('Connected to signaling server');
        });

        socket.on('registered', (data) => {
            console.log('Registered as:', data.type);
            addMessage(`Registered as ${data.type}`, 'system');
        });

        socket.on('client-connected', (data) => {
            console.log('Client connected:', data.type);
            addMessage(`${data.type} is now online`, 'system');
        });

        socket.on('client-disconnected', (data) => {
            console.log('Client disconnected:', data.type);
            addMessage(`${data.type} went offline`, 'system');
        });

        socket.on('disconnect', () => {
            console.log('Disconnected from signaling server');
            updateStatus('Disconnected from signaling server', 'disconnected');
            connectBtn.disabled = false;
            callBtn.disabled = true;
            hangupBtn.disabled = true;
            addMessage('Disconnected from signaling server');
        });

        socket.on('offer', async (data) => {
            console.log('Received offer from SonApp');
            addMessage('Received call from SonApp', 'system');
            await handleOffer(data);
        });

        socket.on('answer', async (data) => {
            console.log('Received answer from SonApp');
            await handleAnswer(data);
        });

        socket.on('ice-candidate', async (data) => {
            console.log('Received ICE candidate');
            await handleIceCandidate(data);
        });

        socket.on('error', (error) => {
            console.error('Socket error:', error);
            addMessage(`Error: ${error}`, 'system');
        });

        socket.on('hangup', (data) => {
            console.log('Remote peer hung up');
            addMessage('SonApp ended the call', 'system');
            hangUp();
        });

    } catch (error) {
        console.error('Error connecting to signaling server:', error);
        updateStatus('Failed to connect', 'disconnected');
        addMessage(`Connection failed: ${error.message}`, 'system');
    }
}

async function initiateCall() {
    try {
        updateStatus('Starting call...', 'connecting');
        addMessage('Initiating call to SonApp...', 'system');

        // Get local media stream
        localStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true
        });

        localVideo.srcObject = localStream;

        // Create peer connection
        createPeerConnection();

        // Add local stream to peer connection
        localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, localStream);
        });

        // Create data channel for text messages
        dataChannel = peerConnection.createDataChannel('chat');
        setupDataChannel();

        // Create and send offer
        const offer = await peerConnection.createOffer();
        await peerConnection.setLocalDescription(offer);

        socket.emit('offer', {
            type: 'offer',
            sdp: offer.sdp,
            target: 'SonApp'
        });

        callBtn.disabled = true;
        hangupBtn.disabled = false;
        updateStatus('Calling SonApp...', 'connecting');

    } catch (error) {
        console.error('Error initiating call:', error);
        addMessage(`Call failed: ${error.message}`, 'system');
        updateStatus('Call failed', 'disconnected');
    }
}

function createPeerConnection() {
    peerConnection = new RTCPeerConnection(config);

    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            console.log('Sending ICE candidate');
            socket.emit('ice-candidate', {
                candidate: event.candidate,
                target: 'SonApp'
            });
        }
    };

    peerConnection.ontrack = (event) => {
        console.log('Received remote track');
        if (remoteVideo.srcObject !== event.streams[0]) {
            remoteVideo.srcObject = event.streams[0];
            addMessage('Video call connected!', 'system');
            updateStatus('Call connected', 'connected');
        }
    };

    peerConnection.ondatachannel = (event) => {
        dataChannel = event.channel;
        setupDataChannel();
    };

    peerConnection.onconnectionstatechange = () => {
        console.log('Connection state:', peerConnection.connectionState);
        if (peerConnection.connectionState === 'connected') {
            updateStatus('Call connected', 'connected');
        } else if (peerConnection.connectionState === 'disconnected' ||
                   peerConnection.connectionState === 'failed') {
            updateStatus('Call disconnected', 'disconnected');
            hangUp();
        }
    };

    peerConnection.oniceconnectionstatechange = () => {
        console.log('ICE connection state:', peerConnection.iceConnectionState);
    };
}

function setupDataChannel() {
    if (!dataChannel) return;

    dataChannel.onopen = () => {
        console.log('Data channel opened');
        messageInput.disabled = false;
        sendBtn.disabled = false;
        addMessage('Chat enabled', 'system');
    };

    dataChannel.onclose = () => {
        console.log('Data channel closed');
        messageInput.disabled = true;
        sendBtn.disabled = true;
    };

    dataChannel.onmessage = (event) => {
        console.log('Received message:', event.data);
        addMessage(`SonApp: ${event.data}`, 'received');
    };

    dataChannel.onerror = (error) => {
        console.error('Data channel error:', error);
    };
}

async function handleOffer(data) {
    try {
        // Get local media stream
        if (!localStream) {
            localStream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true
            });
            localVideo.srcObject = localStream;
        }

        // Create peer connection
        createPeerConnection();

        // Add local stream
        localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, localStream);
        });

        // Set remote description
        await peerConnection.setRemoteDescription(new RTCSessionDescription({
            type: 'offer',
            sdp: data.sdp
        }));

        // Create answer
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);

        // Send answer
        socket.emit('answer', {
            type: 'answer',
            sdp: answer.sdp,
            target: 'SonApp'
        });

        callBtn.disabled = true;
        hangupBtn.disabled = false;
        updateStatus('Call connected', 'connecting');

    } catch (error) {
        console.error('Error handling offer:', error);
        addMessage(`Error handling call: ${error.message}`, 'system');
    }
}

async function handleAnswer(data) {
    try {
        await peerConnection.setRemoteDescription(new RTCSessionDescription({
            type: 'answer',
            sdp: data.sdp
        }));
        console.log('Remote description set');
    } catch (error) {
        console.error('Error handling answer:', error);
        addMessage(`Error: ${error.message}`, 'system');
    }
}

async function handleIceCandidate(data) {
    try {
        if (data.candidate && peerConnection) {
            await peerConnection.addIceCandidate(new RTCIceCandidate(data.candidate));
            console.log('ICE candidate added');
        }
    } catch (error) {
        console.error('Error handling ICE candidate:', error);
    }
}

function sendMessage() {
    const message = messageInput.value.trim();
    if (message && dataChannel && dataChannel.readyState === 'open') {
        dataChannel.send(message);
        addMessage(`You: ${message}`, 'sent');
        messageInput.value = '';
    }
}

function hangUp() {
    console.log('Hanging up...');

    if (dataChannel) {
        dataChannel.close();
        dataChannel = null;
    }

    if (peerConnection) {
        peerConnection.close();
        peerConnection = null;
    }

    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }

    localVideo.srcObject = null;
    remoteVideo.srcObject = null;

    callBtn.disabled = false;
    hangupBtn.disabled = true;
    messageInput.disabled = true;
    sendBtn.disabled = true;

    updateStatus('Call ended', 'disconnected');
    addMessage('Call ended', 'system');

    if (socket && socket.connected) {
        socket.emit('hangup', { target: 'SonApp' });
    }
}
