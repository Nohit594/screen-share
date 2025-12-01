// receiver.js
const socket = io();
const roomInput = document.getElementById("roomId");
const joinBtn = document.getElementById("joinBtn");
const remoteVideo = document.getElementById("remoteVideo");

const fullScreenBtn = document.getElementById("fullScreenBtn");

let roomId;
let pc;

// STUN config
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

  // Create peer connection and wait for offer
  createPeerConnection();
};

fullScreenBtn.onclick = () => {
  if (remoteVideo.requestFullscreen) {
    remoteVideo.requestFullscreen();
  } else if (remoteVideo.webkitRequestFullscreen) { /* Safari */
    remoteVideo.webkitRequestFullscreen();
  } else if (remoteVideo.msRequestFullscreen) { /* IE11 */
    remoteVideo.msRequestFullscreen();
  }
};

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

  pc.ontrack = (event) => {
    console.log("Got remote track");
    remoteVideo.srcObject = event.streams[0];
    fullScreenBtn.disabled = false;
  };

  pc.onconnectionstatechange = () => {
    console.log("Connection state:", pc.connectionState);
  };
}

// When sender sends an offer
socket.on("offer", async (offer) => {
  if (!pc) createPeerConnection();
  try {
    await pc.setRemoteDescription(offer);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    socket.emit("answer", { roomId, answer });
  } catch (err) {
    console.error("Error handling offer on receiver:", err);
  }
});

// ICE candidates from sender
socket.on("ice-candidate", async (candidate) => {
  if (!pc) return;
  try {
    await pc.addIceCandidate(candidate);
  } catch (err) {
    console.error("Error adding ICE candidate on receiver:", err);
  }
});
