const authPanel = document.getElementById("authPanel");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authStatus = document.getElementById("authStatus");

const registerBtn = document.getElementById("registerBtn");
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
let loggedInEmail = "";
const AUTH_URL = "http://localhost:8080/api/auth";

const lobby = document.getElementById("lobby");
const gameContainer = document.getElementById("gameContainer");
const networkPanel = document.getElementById("networkPanel");
const winOverlay = document.getElementById("winOverlay");
const winnerText = document.getElementById("winnerText");

const joinBtn = document.getElementById("joinBtn");
const demoBtn = document.getElementById("demoBtn");
const leaveBtn = document.getElementById("leaveBtn");
const playAgainBtn = document.getElementById("playAgainBtn");
const toggleNetBtn = document.getElementById("toggleNetBtn");
const randomRoomBtn = document.getElementById("randomRoomBtn");
const copyLinkBtn = document.getElementById("copyLinkBtn");

const playerNameInput = document.getElementById("playerName");
const serverIpInput = document.getElementById("serverIp");
const roomCodeInput = document.getElementById("roomCode");
const qrImage = document.getElementById("qrImage");
const lobbyStatus = document.getElementById("lobbyStatus");

const modeBadge = document.getElementById("modeBadge");
const activeRoomEl = document.getElementById("activeRoom");
const p1NameEl = document.getElementById("p1Name");
const p2NameEl = document.getElementById("p2Name");
const p1ScoreEl = document.getElementById("p1Score");
const p2ScoreEl = document.getElementById("p2Score");

const netStatusEl = document.getElementById("netStatus");
const netModeEl = document.getElementById("netMode");
const netServerEl = document.getElementById("netServer");
const netPingEl = document.getElementById("netPing");
const netRateEl = document.getElementById("netRate");

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const WIN_SCORE = 7;
const onlineCountEl = document.getElementById("onlineCount");
const onlinePlayersListEl = document.getElementById("onlinePlayersList");
// SELECTED ROOM PLAYERS
const selectedRoomLabelEl =
    document.getElementById("selectedRoomLabel");

const roomPlayersCountEl =
    document.getElementById("roomPlayersCount");

const roomPlayersListEl =
    document.getElementById("roomPlayersList");
let ws = null;


function connectToServer() {

    if (ws && (ws.readyState === WebSocket.OPEN ||
               ws.readyState === WebSocket.CONNECTING)) {
        return;
    }

    const serverAddr = serverIpInput.value.trim() || "localhost:8080";

    lobbyStatus.textContent = "Connecting to server...";

    try {
        ws = new WebSocket(`ws://${serverAddr}/ws`);
    } catch (error) {
        lobbyStatus.textContent = "Unable to connect to server.";
        return;
    }

    ws.onopen = () => {

        netStatusEl.textContent = "Connected";
        netStatusEl.style.color = "#4ade80";

        netServerEl.textContent = serverAddr;
        netModeEl.textContent = "LAN / WebSocket";

        lobbyStatus.textContent = "Connected! Welcome to the lobby.";

        // Register this authenticated player
        sendJson({
            type: "PRESENCE",
            email: loggedInEmail,
            name: playerNameInput.value.trim() || "Player"
        });

        // Watch the currently selected room
        roomCode = (roomCodeInput.value.trim() || "A7K2").toUpperCase();

        if (selectedRoomLabelEl) {
            selectedRoomLabelEl.textContent = roomCode;
        }

        sendJson({
            type: "WATCH_ROOM",
            room: roomCode
        });
    };

    ws.onmessage = (event) => {

        msgCount++;

        try {
            const data = JSON.parse(event.data);

            console.log("SERVER MESSAGE:", data);

            // =====================================
            // GLOBAL ONLINE PLAYERS
            // =====================================
            if (data.type === "ONLINE_PLAYERS") {

                const players = Array.isArray(data.players)
                    ? data.players : [];

                onlineCountEl.textContent = `${players.length} ONLINE`;
                onlinePlayersListEl.innerHTML = "";

                if (players.length === 0) {
                    onlinePlayersListEl.textContent =
                        "No players online yet.";
                    return;
                }

                players.forEach((name) => {

                    const card = document.createElement("div");
                    card.className = "online-player";

                    const avatar = document.createElement("div");
                    avatar.className = "online-avatar";
                    avatar.textContent =
                        String(name).trim().charAt(0).toUpperCase() || "?";

                    const label = document.createElement("span");
                    label.textContent = name;

                    card.appendChild(avatar);
                    card.appendChild(label);

                    onlinePlayersListEl.appendChild(card);
                });

            }

            // =====================================
            // PLAYERS IN SELECTED ROOM
            // =====================================
            else if (data.type === "ROOM_PLAYERS") {

                const players = Array.isArray(data.players)
                    ? data.players : [];

                const selectedRoom =
                    (roomCodeInput.value.trim() || "A7K2").toUpperCase();

                const responseRoom =
                    String(data.room || "").toUpperCase();

                // Ignore outdated responses for another room
                if (responseRoom !== selectedRoom) {
                    return;
                }

                if (selectedRoomLabelEl) {
                    selectedRoomLabelEl.textContent = selectedRoom;
                }

                if (roomPlayersCountEl) {
                    roomPlayersCountEl.textContent =
                        `${players.length} / 2 PLAYERS`;
                }

                if (!roomPlayersListEl) {
                    return;
                }

                roomPlayersListEl.innerHTML = "";

                if (players.length === 0) {

                    const emptyMessage = document.createElement("div");
                    emptyMessage.className = "empty-players";
                    emptyMessage.textContent =
                        "No players in this room yet.";

                    roomPlayersListEl.appendChild(emptyMessage);
                    return;
                }

                players.forEach((name) => {

                    const card = document.createElement("div");
                    card.className = "online-player";

                    const avatar = document.createElement("div");
                    avatar.className = "online-avatar room-avatar";

                    avatar.textContent =
                        String(name).trim().charAt(0).toUpperCase() || "?";

                    const label = document.createElement("span");
                    label.textContent = name;

                    card.appendChild(avatar);
                    card.appendChild(label);

                    roomPlayersListEl.appendChild(card);
                });

            }

            // =====================================
            // PLAYER JOINED GAME
            // =====================================
            else if (data.type === "JOINED") {

                myPlayer = data.player;

                p1NameEl.textContent = data.p1Name;
                p2NameEl.textContent = data.p2Name;

                lobbyStatus.textContent =
                    `You joined as Player ${myPlayer}!`;

            }

            // =====================================
            // GAME STATE
            // =====================================
            else if (data.type === "STATE") {

                if (data.puck) {
                    gameState.puck.x = data.puck.x;
                    gameState.puck.y = data.puck.y;
                }

                if (data.p1) {
                    gameState.p1.x = data.p1.x;
                    gameState.p1.y = data.p1.y;
                }

                if (data.p2) {
                    gameState.p2.x = data.p2.x;
                    gameState.p2.y = data.p2.y;
                }

                if (Array.isArray(data.score)) {
                    gameState.score = data.score;
                    updateScoreUI();
                }

            }

            // =====================================
            // NETWORK PING
            // =====================================
            else if (data.type === "PONG" && lastPingSent > 0) {

                netPingEl.textContent =
                    `${Math.round(performance.now() - lastPingSent)} ms`;

            }

            // =====================================
            // SERVER ERROR
            // =====================================
            else if (data.type === "ERROR") {

                lobbyStatus.textContent =
                    data.message || "Server error.";
            }

        } catch (error) {
            console.error("Invalid server message:", error);
        }
    };

    ws.onclose = () => {

        netStatusEl.textContent = "Disconnected";
        netStatusEl.style.color = "#f87171";

        myPlayer = 0;
    };

    ws.onerror = () => {
        lobbyStatus.textContent =
            "Could not reach server. Check your backend.";
    };
}

let isDemoMode = false;
let animId = null;
let roomCode = "A7K2";
let playerName = "Player1";
let myPlayer = 0; // 0 = not assigned, 1 = Player 1, 2 = Player 2

let msgCount = 0;
let lastPingSent = 0;
let gameOver = false;
let particles = [];

logoutBtn.addEventListener("click", async () => {
    try {
        const response = await fetch(`${AUTH_URL}/logout`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email: loggedInEmail
            })
        });

        if (!response.ok) {
            throw new Error("Logout failed");
        }

        // Close the WebSocket connection
        if (ws && ws.readyState !== WebSocket.CLOSED) {
            ws.close(1000, "User logged out");
        }

        ws = null;
        myPlayer = 0;

        // Stop the game animation
        if (animId) {
            cancelAnimationFrame(animId);
            animId = null;
        }

        loggedInEmail = "";

        gameContainer.classList.add("hidden");
        lobby.classList.add("hidden");
        authPanel.classList.remove("hidden");
        winOverlay.classList.add("hidden");

        authPassword.value = "";
        authStatus.textContent = "You have logged out successfully.";

    } catch (error) {
        console.error("Logout error:", error);
        lobbyStatus.textContent = "Unable to log out. Please try again.";
    }
});

const gameState = {
    puck: { x: 400, y: 250, vx: 6, vy: 4, r: 12 },
    p1: { x: 55, y: 250, r: 24 },
    p2: { x: 745, y: 250, r: 24 },
    score: [0, 0]
};

// AUTHENTICATION

registerBtn.addEventListener("click", async () => {
    const email = authEmail.value.trim();
    const password = authPassword.value;

    if (!email || !password) {
        authStatus.textContent = "Enter email and password.";
        return;
    }

    try {
        const response = await fetch(`${AUTH_URL}/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        authStatus.textContent =
            data.message || data.error || "Registration failed.";

    } catch (error) {
        authStatus.textContent = "Cannot reach the server.";
    }
});


loginBtn.addEventListener("click", async () => {
    const email = authEmail.value.trim();
    const password = authPassword.value;

    if (!email || !password) {
        authStatus.textContent = "Enter email and password.";
        return;
    }

    try {
        const response = await fetch(`${AUTH_URL}/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            authStatus.textContent =
                data.error || "Invalid credentials.";
            return;
        }

        loggedInEmail = email;
        playerNameInput.value = email.split("@")[0];

        authPanel.classList.add("hidden");
        lobby.classList.remove("hidden");

        // Connect to WebSocket immediately after successful login
        connectToServer();

    } catch (error) {
        authStatus.textContent = "Cannot reach the server.";
    }
});

// ROOM AND QR CODE

const urlParams = new URLSearchParams(window.location.search);

if (urlParams.get("room")) {
    roomCodeInput.value = urlParams.get("room").toUpperCase();
}

function getJoinUrl() {
    const server = serverIpInput.value.trim() || "localhost:8080";
    const room = (roomCodeInput.value.trim() || "A7K2").toUpperCase();

    return `http://${server}/?room=${encodeURIComponent(room)}`;
}

function updateQrCode() {
    const joinUrl = getJoinUrl();

    qrImage.src =
        `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(joinUrl)}`;
}

serverIpInput.addEventListener("input", updateQrCode);
roomCodeInput.addEventListener("input", updateQrCode);

roomCodeInput.addEventListener("input", () => {

    const selectedRoom =
        (roomCodeInput.value.trim() || "A7K2").toUpperCase();

    // Update the room label immediately
    if (selectedRoomLabelEl) {
        selectedRoomLabelEl.textContent = selectedRoom;
    }

    // Request updated room players
    if (ws && ws.readyState === WebSocket.OPEN) {

        sendJson({
            type: "WATCH_ROOM",
            room: selectedRoom
        });
    }
});


updateQrCode();

randomRoomBtn.addEventListener("click", () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";

    for (let i = 0; i < 4; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }

    roomCodeInput.value = code;
    updateQrCode();
});

copyLinkBtn.addEventListener("click", () => {
    navigator.clipboard?.writeText(getJoinUrl());

    copyLinkBtn.textContent = "Copied!";

    setTimeout(() => {
        copyLinkBtn.textContent = "Copy Join Link";
    }, 1200);
});

// NETWORK PANEL

function toggleNetworkPanel() {
    networkPanel.classList.toggle("hidden");
}

toggleNetBtn.addEventListener("click", toggleNetworkPanel);

window.addEventListener("keydown", (e) => {
    if (e.key === "F3") {
        e.preventDefault();
        toggleNetworkPanel();
    }
});

// LOCAL DEMO

demoBtn.addEventListener("click", () => {
    isDemoMode = true;
    myPlayer = 1;

    playerName = playerNameInput.value.trim() || "Maria_23";
    roomCode = (roomCodeInput.value.trim() || "A7K2").toUpperCase();

    p1NameEl.textContent = playerName;
    p2NameEl.textContent = "AI_BOT";

    activeRoomEl.textContent = roomCode;
    modeBadge.textContent = "LOCAL DEMO";

    netStatusEl.textContent = "Local Sim";
    netStatusEl.style.color = "#38bdf8";

    netModeEl.textContent = "Demo vs AI";
    netServerEl.textContent = "Browser Local";
    netPingEl.textContent = "0 ms";

    resetMatch();

    lobby.classList.add("hidden");
    gameContainer.classList.remove("hidden");

    if (animId) cancelAnimationFrame(animId);

    animId = requestAnimationFrame(renderLoop);
});

// MULTIPLAYER CONNECTION


// MULTIPLAYER CONNECTION
joinBtn.addEventListener("click", () => {

    isDemoMode = false;
    myPlayer = 0;

    playerName = playerNameInput.value.trim() || "Player1";
    roomCode = (roomCodeInput.value.trim() || "A7K2").toUpperCase();

    if (!ws || ws.readyState !== WebSocket.OPEN) {
        lobbyStatus.textContent =
            "Not connected to server. Please log in again.";
        return;
    }

    lobbyStatus.textContent = `Joining room ${roomCode}...`;

    netModeEl.textContent = "LAN / WebSocket";
    modeBadge.textContent = "LAN LIVE";
    activeRoomEl.textContent = roomCode;

    // Watch the selected room
    sendJson({
        type: "WATCH_ROOM",
        room: roomCode
    });

    // Join the selected room
    sendJson({
        type: "JOIN",
        room: roomCode
    });

    resetMatch();

    lobby.classList.add("hidden");
    gameContainer.classList.remove("hidden");

    if (animId) {
        cancelAnimationFrame(animId);
    }

    animId = requestAnimationFrame(renderLoop);
});


// LEAVE GAME


leaveBtn.addEventListener("click", () => {

    // Tell the backend that we are leaving the room
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
            type: "LEAVE"
        }));
    }

    // Reset the local game
    myPlayer = 0;

    if (animId) {
        cancelAnimationFrame(animId);
        animId = null;
    }

    gameContainer.classList.add("hidden");
    lobby.classList.remove("hidden");
    winOverlay.classList.add("hidden");

    lobbyStatus.textContent = "Status: Online — In Lobby";

});


// RESTART GAME

playAgainBtn.addEventListener("click", () => {
    if (isDemoMode) {
        resetMatch();
    } else {
        sendJson({ type: "RESTART", room: roomCode });
    }
});

// SEND MESSAGE TO SERVER

function sendJson(payload) {
    if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(payload));
    }
}

// RESET FUNCTIONS

function resetPuck(dir = 1) {
    gameState.puck.x = canvas.width / 2;
    gameState.puck.y = canvas.height / 2;

    gameState.puck.vx = 5.5 * dir;
    gameState.puck.vy = Math.random() * 6 - 3;
}

function resetMatch() {
    gameState.score = [0, 0];

    gameState.p1.x = 55;
    gameState.p1.y = canvas.height / 2;

    gameState.p2.x = canvas.width - 55;
    gameState.p2.y = canvas.height / 2;

    gameOver = false;

    winOverlay.classList.add("hidden");

    updateScoreUI();
    resetPuck(1);
}

function updateScoreUI() {
    p1ScoreEl.textContent = gameState.score[0];
    p2ScoreEl.textContent = gameState.score[1];

    if (
        gameState.score[0] >= WIN_SCORE ||
        gameState.score[1] >= WIN_SCORE
    ) {
        gameOver = true;

        const p1Won = gameState.score[0] >= WIN_SCORE;

        winnerText.textContent = p1Won
            ? `${p1NameEl.textContent} WINS!`
            : `${p2NameEl.textContent} WINS!`;

        winnerText.style.color = p1Won ? "#00f0ff" : "#ff2ea6";

        winOverlay.classList.remove("hidden");
    }
}

// PLAYER MOVEMENT — IMPORTANT FIX

function handlePointerMove(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const rawX = (clientX - rect.left) * scaleX;
    const rawY = (clientY - rect.top) * scaleY;

    const y = Math.max(
        24,
        Math.min(canvas.height - 24, rawY)
    );

    // LOCAL DEMO: CONTROL LEFT PADDLE
    if (isDemoMode) {
        const x = Math.max(
            24,
            Math.min(canvas.width / 2 - 24, rawX)
        );

        gameState.p1.x = x;
        gameState.p1.y = y;

        return;
    }

    // MULTIPLAYER: WAIT FOR SERVER ASSIGNMENT
    if (!ws || ws.readyState !== WebSocket.OPEN || myPlayer === 0) {
        return;
    }

    let x;

    // PLAYER 1 CONTROLS LEFT PADDLE ONLY
    if (myPlayer === 1) {
        x = Math.max(
            24,
            Math.min(canvas.width / 2 - 24, rawX)
        );

        gameState.p1.x = x;
        gameState.p1.y = y;
    }

    // PLAYER 2 CONTROLS RIGHT PADDLE ONLY
    else if (myPlayer === 2) {
        x = Math.max(
            canvas.width / 2 + 24,
            Math.min(canvas.width - 24, rawX)
        );

        gameState.p2.x = x;
        gameState.p2.y = y;
    }

    sendJson({
        type: "MOVE",
        room: roomCode,
        x: Math.round(x),
        y: Math.round(y)
    });
}

canvas.addEventListener("mousemove", (e) => {
    handlePointerMove(e.clientX, e.clientY);
});

canvas.addEventListener("touchmove", (e) => {
    if (e.touches.length > 0) {
        e.preventDefault();

        handlePointerMove(
            e.touches[0].clientX,
            e.touches[0].clientY
        );
    }
}, { passive: false });

// VISUAL EFFECTS

function spawnSparks(x, y, color) {
    for (let i = 0; i < 12; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 4;

        particles.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            color
        });
    }
}

// LOCAL DEMO PHYSICS

function updateDemoPhysics() {
    if (gameOver) return;

    const p = gameState.puck;

    p.x += p.vx;
    p.y += p.vy;

    if (p.y - p.r <= 0 || p.y + p.r >= canvas.height) {
        p.vy *= -1;

        p.y = Math.max(
            p.r,
            Math.min(canvas.height - p.r, p.y)
        );

        spawnSparks(p.x, p.y, "#38bdf8");
    }

    const targetY = p.y;

    gameState.p2.y +=
        (targetY - gameState.p2.y) * 0.08;

    gameState.p2.y = Math.max(
        gameState.p2.r,
        Math.min(
            canvas.height - gameState.p2.r,
            gameState.p2.y
        )
    );

    checkPaddleHit(gameState.p1, "#00f0ff");
    checkPaddleHit(gameState.p2, "#ff2ea6");

    const inGoalY =
        p.y > canvas.height / 2 - 75 &&
        p.y < canvas.height / 2 + 75;

    if (p.x - p.r <= 0) {
        if (inGoalY) {
            gameState.score[1]++;

            spawnSparks(10, p.y, "#ff2ea6");

            updateScoreUI();
            resetPuck(1);
        } else {
            p.vx = Math.abs(p.vx);
        }
    } else if (p.x + p.r >= canvas.width) {
        if (inGoalY) {
            gameState.score[0]++;

            spawnSparks(canvas.width - 10, p.y, "#00f0ff");

            updateScoreUI();
            resetPuck(-1);
        } else {
            p.vx = -Math.abs(p.vx);
        }
    }
}

function checkPaddleHit(paddle, color) {
    const p = gameState.puck;

    const dx = p.x - paddle.x;
    const dy = p.y - paddle.y;

    const dist = Math.hypot(dx, dy);
    const minDist = p.r + paddle.r;

    if (dist < minDist) {
        const angle = Math.atan2(dy, dx);

        const speed = Math.min(
            12,
            Math.hypot(p.vx, p.vy) * 1.06
        );

        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;

        p.x = paddle.x + Math.cos(angle) * (minDist + 1);
        p.y = paddle.y + Math.sin(angle) * (minDist + 1);

        spawnSparks(p.x, p.y, color);
    }
}

// NETWORK MONITORING

setInterval(() => {
    netRateEl.textContent = isDemoMode
        ? "60 /s (sim)"
        : `${msgCount} /s`;

    msgCount = 0;

    if (!isDemoMode && ws && ws.readyState === WebSocket.OPEN) {
        lastPingSent = performance.now();

        sendJson({
            type: "PING",
            t: Date.now()
        });
    }
}, 1000);

// RENDER GAME

function renderLoop() {
    if (isDemoMode) {
        updateDemoPhysics();
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "rgba(0, 240, 255, 0.25)";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(
        canvas.width / 2,
        canvas.height / 2,
        65,
        0,
        Math.PI * 2
    );
    ctx.stroke();

    ctx.fillStyle = "rgba(0, 240, 255, 0.3)";
    ctx.fillRect(
        0,
        canvas.height / 2 - 75,
        8,
        150
    );

    ctx.fillStyle = "rgba(255, 46, 166, 0.3)";
    ctx.fillRect(
        canvas.width - 8,
        canvas.height / 2 - 75,
        8,
        150
    );

    particles = particles.filter((pt) => pt.life > 0);

    for (const pt of particles) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life -= 0.04;

        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.globalAlpha = 1;

    drawGlowCircle(
        gameState.p1.x,
        gameState.p1.y,
        gameState.p1.r,
        "#00f0ff"
    );

    drawGlowCircle(
        gameState.p2.x,
        gameState.p2.y,
        gameState.p2.r,
        "#ff2ea6"
    );

    drawGlowCircle(
        gameState.puck.x,
        gameState.puck.y,
        gameState.puck.r,
        "#f8fafc"
    );

    if (!gameContainer.classList.contains("hidden")) {
        animId = requestAnimationFrame(renderLoop);
    }
}

function drawGlowCircle(x, y, r, color) {
    ctx.save();

    ctx.shadowBlur = 20;
    ctx.shadowColor = color;
    ctx.fillStyle = color;

    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
}