// sender.js
const socket = io();
const roomInput = document.getElementById("roomId");
const joinBtn = document.getElementById("joinBtn");
const startShareBtn = document.getElementById("startShareBtn");
const stopShareBtn = document.getElementById("stopShareBtn");
const localVideo = document.getElementById("localVideo");

let roomId;
let pc;
let localStream;

// Basic STUN config
const rtcConfig = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" }
  ]
};

joinBtn.onclick = () => {
  roomId = roomInput.value.trim();
  if (!roomId) {
    alert("Please enter a session code.");
    return;
  }
  socket.emit("join-room", roomId);
  joinBtn.disabled = true;
  roomInput.disabled = true;
  startShareBtn.disabled = false;
};

startShareBtn.onclick = async () => {
  try {
    // Capture screen (may show a prompt with options)
    localStream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: false
    });

    localVideo.srcObject = localStream;

    createPeerConnection();

    // Add all tracks to RTCPeerConnection
    localStream.getTracks().forEach(track => {
      pc.addTrack(track, localStream);
      
      // Handle user stopping via browser UI
      track.onended = () => {
        stopScreenShare();
      };
    });

    // Create and send offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    socket.emit("offer", { roomId, offer });
    
    startShareBtn.disabled = true;
    stopShareBtn.disabled = false;
  } catch (err) {
    console.error("Error starting screen share:", err);
    alert("Screen sharing failed: " + err.message);
  }
};

stopShareBtn.onclick = () => {
  stopScreenShare();
};

function stopScreenShare() {
  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
    localStream = null;
  }
  
  if (pc) {
    pc.close();
    pc = null;
  }
  
  localVideo.srcObject = null;
  startShareBtn.disabled = false;
  stopShareBtn.disabled = true;
  
  // Optional: notify receiver or just let them handle track removal
  // For now, local cleanup is sufficient as per plan
}

function createPeerConnection() {
  pc = new RTCPeerConnection(rtcConfig);

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit("ice-candidate", {
        roomId,
        candidate: event.candidate
      });
    }
  };

  pc.onconnectionstatechange = () => {
    console.log("Connection state:", pc.connectionState);
  };
}

// Listen for answer from receiver
socket.on("answer", async (answer) => {
  if (!pc) return;
  try {
    await pc.setRemoteDescription(answer);
  } catch (err) {
    console.error("Error setting remote description on sender:", err);
  }
});

// Listen for ICE candidates from receiver
socket.on("ice-candidate", async (candidate) => {
  try {
    await pc.addIceCandidate(candidate);
  } catch (err) {
    console.error("Error adding ICE candidate on sender:", err);
  }
});
