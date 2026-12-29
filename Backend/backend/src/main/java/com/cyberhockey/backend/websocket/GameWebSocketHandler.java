
package com.cyberhockey.backend.websocket;

import com.cyberhockey.backend.service.AuthService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.hibernate.sql.Update;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class GameWebSocketHandler extends TextWebSocketHandler {

    private final ObjectMapper mapper = new ObjectMapper();
    private final AuthService authService;

    public GameWebSocketHandler(AuthService authService) {
        this.authService = authService;
    }

    // All authenticated online players
    private final Map<String, WebSocketSession> connectedPlayers =
            new ConcurrentHashMap<>();

    private final Map<String, String> connectedPlayerNames =
            new ConcurrentHashMap<>();

    private final Map<String, String> sessionEmails =
            new ConcurrentHashMap<>();

    private final Map<String, String> emailSessions =
            new ConcurrentHashMap<>();

    // Room management
    private final Map<String, Room> rooms = new ConcurrentHashMap<>();
    private final Map<String, String> playerRooms =
            new ConcurrentHashMap<>();

    // The room each lobby player is currently viewing
    private final Map<String, String> watchedRooms =
            new ConcurrentHashMap<>();

    private static final int WIDTH = 800;
    private static final int HEIGHT = 500;
    private static final int WIN_SCORE = 7;

    private static class Room {
        WebSocketSession p1;
        WebSocketSession p2;

        String p1Name = "Player 1";
        String p2Name = "Player 2";

        double p1x = 55, p1y = 250;
        double p2x = 745, p2y = 250;

        double puckX = 400, puckY = 250;
        double vx = 5.5, vy = 2;

        int score1 = 0, score2 = 0;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession session) {
        System.out.println("WebSocket connection opened: " + session.getId());
    }

    @Override
    protected void handleTextMessage(
            WebSocketSession session,
            TextMessage message) throws Exception {

        JsonNode data = mapper.readTree(message.getPayload());
        String type = data.path("type").asText();

        // Register a successfully authenticated player
        if ("PRESENCE".equals(type)) {
            registerPresence(session, data);
            return;
        }

        // All other messages require registered presence
        if (!sessionEmails.containsKey(session.getId())) {
            send(session, Map.of(
                    "type", "ERROR",
                    "message", "Please log in first."
            ));
            return;
        }

        if ("PING".equals(type)) {
            send(session, Map.of("type", "PONG"));
            return;
        }

        if ("WATCH_ROOM".equals(type)) {
            String code = data.path("room").asText("A7K2")
                    .trim().toUpperCase();

            if (code.isBlank()) {
                code = "A7K2";
            }

            watchedRooms.put(session.getId(), code);
            sendRoomPlayers(session, code);
            return;
        }

        if ("JOIN".equals(type)) {
    joinRoom(session, data);
    return;
}

if ("FIND_MATCH".equals(type)) {
    findMatch(session);
    return;
}
if ("CREATE_ROOM".equals(type)) {
    createPrivateRoom(session);
    return;
}

if ("JOIN_PRIVATE_ROOM".equals(type)) {
    joinPrivateRoom(session, data);
    return;
}

        if ("LEAVE".equals(type)) {
            leaveRoom(session);
            return;
        }

        String roomCode = playerRooms.get(session.getId());
        if (roomCode == null) return;

        Room room = rooms.get(roomCode);
        if (room == null) return;

        synchronized (room) {
            switch (type) {
                case "MOVE" -> {
                    double x = data.path("x").asDouble();
                    double y = data.path("y").asDouble();

                    y = Math.max(24, Math.min(HEIGHT - 24, y));

                    if (session == room.p1) {
                        room.p1x = Math.max(
                                24,
                                Math.min(WIDTH / 2.0 - 24, x)
                        );
                        room.p1y = y;

                    } else if (session == room.p2) {
                        room.p2x = Math.max(
                                WIDTH / 2.0 + 24,
                                Math.min(WIDTH - 24, x)
                        );
                        room.p2y = y;
                    }
                }

                case "RESTART" -> {
                    room.score1 = 0;
                    room.score2 = 0;
                    resetPuck(room, 1);
                }
            }
        }
    }

    private void registerPresence(
            WebSocketSession session,
            JsonNode data) {

        String email = data.path("email").asText()
                .trim().toLowerCase();

        String playerName = data.path("name").asText("Player").trim();

        if (email.isBlank() || !authService.isLoggedIn(email)) {
            send(session, Map.of(
                    "type", "ERROR",
                    "message", "Authentication required."
            ));
            return;
        }

        // Prevent multiple WebSocket connections for one account
        String existingSessionId = emailSessions.get(email);

        if (existingSessionId != null
                && !existingSessionId.equals(session.getId())) {

            send(session, Map.of(
                    "type", "ERROR",
                    "message", "This account already has an active connection."
            ));
            return;
        }

        if (playerName.isBlank()) {
            playerName = "Player";
        }

        connectedPlayers.put(session.getId(), session);
        connectedPlayerNames.put(session.getId(), playerName);
        sessionEmails.put(session.getId(), email);
        emailSessions.put(email, session.getId());

        System.out.println("Player online: " + playerName);

        broadcastOnlinePlayers();
    }

    private void joinRoom(
            WebSocketSession session,
            JsonNode data) {

        String code = data.path("room").asText("A7K2")
                .trim().toUpperCase();

        if (code.isBlank()) {
            code = "A7K2";
        }

        String playerName = connectedPlayerNames.get(session.getId());

        if (playerName == null) return;

        String currentRoom = playerRooms.get(session.getId());

        if (currentRoom != null) {
            if (currentRoom.equals(code)) {
                Room existingRoom = rooms.get(code);

                if (existingRoom != null) {
                    synchronized (existingRoom) {
                        notifyJoined(existingRoom, code);
                    }
                }
                return;
            }

            leaveRoom(session);
        }

        Room room = rooms.computeIfAbsent(code, key -> new Room());

        synchronized (room) {

            if (room.p1 == null || !room.p1.isOpen()) {
                room.p1 = session;
                room.p1Name = playerName;

            } else if (room.p2 == null || !room.p2.isOpen()) {
                room.p2 = session;
                room.p2Name = playerName;

            } else {
                send(session, Map.of(
                        "type", "ERROR",
                        "message", "Room is full."
                ));
                return;
            }

            playerRooms.put(session.getId(), code);
            watchedRooms.put(session.getId(), code);

            notifyJoined(room, code);
        }

        System.out.println("Player joined room " + code + ": " + playerName);

        broadcastRoomPlayers(code);
    }
     
private synchronized void createPrivateRoom(WebSocketSession session) {

    String playerName = connectedPlayerNames.get(session.getId());

    if (playerName == null) {
        return;
    }

    // Leave any previous room
    leaveRoom(session);

    // Generate a unique room code
    String code;

    do {
        code = generateRoomCode();
    } while (rooms.containsKey(code));

    Room room = new Room();

    synchronized (room) {
        room.p1 = session;
        room.p1Name = playerName;

        rooms.put(code, room);
        playerRooms.put(session.getId(), code);
        watchedRooms.put(session.getId(), code);

        notifyJoined(room, code);
    }

    System.out.println(
        "Private room created: " + code + " by " + playerName
    );

    broadcastRoomPlayers(code);

    send(session, Map.of(
        "type", "PRIVATE_ROOM_CREATED",
        "room", code,
        "inviteLink", "/?room=" + code
    ));
}

    private synchronized void findMatch(WebSocketSession session) {

    String playerName = connectedPlayerNames.get(session.getId());

    if (playerName == null) {
        return;
    }

    // Remove the player from their previous room, if necessary
    leaveRoom(session);

    // Find all rooms waiting for a second player
    List<String> waitingRooms = new ArrayList<>();

    for (Map.Entry<String, Room> entry : rooms.entrySet()) {

        Room room = entry.getValue();

        synchronized (room) {
            boolean waiting =
                    room.p1 != null &&
                    room.p1.isOpen() &&
                    (room.p2 == null || !room.p2.isOpen());

            if (waiting) {
                waitingRooms.add(entry.getKey());
            }
        }
    }

    String selectedRoom;

    if (!waitingRooms.isEmpty()) {

        // Select a random waiting room
        selectedRoom = waitingRooms.get(
                (int) (Math.random() * waitingRooms.size())
        );

    } else {

        // Create a new unique room
        do {
            selectedRoom = generateRoomCode();
        } while (rooms.containsKey(selectedRoom));
    }

    // Join the selected room
    Room room = rooms.computeIfAbsent(
            selectedRoom,
            key -> new Room()
    );

    synchronized (room) {

        if (room.p1 == null || !room.p1.isOpen()) {

            room.p1 = session;
            room.p1Name = playerName;

        } else if (room.p2 == null || !room.p2.isOpen()) {

            room.p2 = session;
            room.p2Name = playerName;

        } else {

            send(session, Map.of(
                    "type", "ERROR",
                    "message", "Room is full. Please try again."
            ));

            return;
        }

        playerRooms.put(session.getId(), selectedRoom);
        watchedRooms.put(session.getId(), selectedRoom);

        notifyJoined(room, selectedRoom);
    }

    System.out.println(
            "Automatic matchmaking: " + playerName +
            " joined room " + selectedRoom
    );

    broadcastRoomPlayers(selectedRoom);
}
  
    private String generateRoomCode() {

    String characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    StringBuilder code = new StringBuilder();

    for (int i = 0; i < 4; i++) {
        int index = (int) (Math.random() * characters.length());
        code.append(characters.charAt(index));
    }

    return code.toString();
}

     
private synchronized void joinPrivateRoom(
        WebSocketSession session,
        JsonNode data) {

    String code = data.path("room").asText("")
            .trim().toUpperCase();

    String playerName = connectedPlayerNames.get(session.getId());

    if (playerName == null || code.isBlank()) {
        return;
    }

    Room room = rooms.get(code);

    if (room == null) {
        send(session, Map.of(
                "type", "ERROR",
                "message", "This invitation is invalid or the room no longer exists."
        ));
        return;
    }

    String currentRoom = playerRooms.get(session.getId());

    if (code.equals(currentRoom)) {
        synchronized (room) {
            notifyJoined(room, code);
        }
        return;
    }

    // Leave the previous room, if necessary
    leaveRoom(session);

    synchronized (room) {

        if (room.p1 == null || !room.p1.isOpen()) {

            room.p1 = session;
            room.p1Name = playerName;

        } else if (room.p2 == null || !room.p2.isOpen()) {

            room.p2 = session;
            room.p2Name = playerName;

        } else {

            send(session, Map.of(
                    "type", "ERROR",
                    "message", "This room is full."
            ));
            return;
        }

        playerRooms.put(session.getId(), code);
        watchedRooms.put(session.getId(), code);

        notifyJoined(room, code);
    }

    System.out.println(
            playerName + " joined private room " + code
    );

    broadcastRoomPlayers(code);
}
 
    private void notifyJoined(Room room, String code) {

        if (room.p1 != null && room.p1.isOpen()) {
            send(room.p1, Map.of(
                    "type", "JOINED",
                    "player", 1,
                    "room", code,
                    "p1Name", room.p1Name,
                    "p2Name", room.p2Name
            ));
        }

        if (room.p2 != null && room.p2.isOpen()) {
            send(room.p2, Map.of(
                    "type", "JOINED",
                    "player", 2,
                    "room", code,
                    "p1Name", room.p1Name,
                    "p2Name", room.p2Name
            ));
        }
    }

   
private void leaveRoom(WebSocketSession session) {

    String code = playerRooms.remove(session.getId());

    if (code == null) return;

    Room room = rooms.get(code);

    if (room != null) {
        synchronized (room) {

            String leavingPlayer = "Player";

            if (session == room.p1) {
                leavingPlayer = room.p1Name;
            } else if (session == room.p2) {
                leavingPlayer = room.p2Name;
            }

            // Notify both players before removing the player
            Map<String, Object> notification = Map.of(
                    "type", "PLAYER_LEFT",
                    "name", leavingPlayer,
                    "room", code
            );

            if (room.p1 != null && room.p1.isOpen()) {
                send(room.p1, notification);
            }

            if (room.p2 != null && room.p2.isOpen()) {
                send(room.p2, notification);
            }

            // Remove the leaving player
            if (session == room.p1) {
                room.p1 = null;
                room.p1Name = "Player 1";
            }

            if (session == room.p2) {
                room.p2 = null;
                room.p2Name = "Player 2";
            }

            if (room.p1 == null && room.p2 == null) {
                rooms.remove(code, room);
            }
        }
    }

    System.out.println("Player left room " + code);

    broadcastRoomPlayers(code);
}

    // Send the players of one selected room to its viewers
    private void sendRoomPlayers(
            WebSocketSession session,
            String code) {

        Room room = rooms.get(code);
        List<String> players = new ArrayList<>();

        if (room != null) {
            synchronized (room) {
                if (room.p1 != null && room.p1.isOpen()) {
                    players.add(room.p1Name);
                }

                if (room.p2 != null && room.p2.isOpen()) {
                    players.add(room.p2Name);
                }
            }
        }

        send(session, Map.of(
                "type", "ROOM_PLAYERS",
                "room", code,
                "players", players
        ));
    }

    // Update only players currently viewing this room
    private void broadcastRoomPlayers(String code) {

        for (WebSocketSession session : connectedPlayers.values()) {
            if (code.equals(watchedRooms.get(session.getId()))) {
                sendRoomPlayers(session, code);
            }
        }
    }

    private void broadcastOnlinePlayers() {

        List<String> players =
                new ArrayList<>(connectedPlayerNames.values());

        Map<String, Object> message = Map.of(
                "type", "ONLINE_PLAYERS",
                "players", players
        );

        for (WebSocketSession session : connectedPlayers.values()) {
            send(session, message);
        }
    }

    @Scheduled(fixedRate = 16)
    public void updateGames() {

        for (Room room : rooms.values()) {
            synchronized (room) {

                if (room.p1 == null || room.p2 == null
                        || !room.p1.isOpen() || !room.p2.isOpen()) {
                    continue;
                }

                updatePhysics(room);
                broadcastState(room);
            }
        }
    }

    private void updatePhysics(Room room) {

        room.puckX += room.vx;
        room.puckY += room.vy;

        if (room.puckY <= 12 || room.puckY >= HEIGHT - 12) {
            room.vy *= -1;
        }

        hitPaddle(room, room.p1x, room.p1y);
        hitPaddle(room, room.p2x, room.p2y);

        boolean inGoal = room.puckY > HEIGHT / 2.0 - 75
                && room.puckY < HEIGHT / 2.0 + 75;

        if (room.puckX <= 0) {
            if (inGoal) room.score2++;
            else room.vx = Math.abs(room.vx);

            resetPuck(room, 1);
        }

        if (room.puckX >= WIDTH) {
            if (inGoal) room.score1++;
            else room.vx = -Math.abs(room.vx);

            resetPuck(room, -1);
        }

        if (room.score1 >= WIN_SCORE || room.score2 >= WIN_SCORE) {
            room.vx = 0;
            room.vy = 0;
        }
    }

    private void hitPaddle(Room room, double px, double py) {

        double dx = room.puckX - px;
        double dy = room.puckY - py;

        if (Math.hypot(dx, dy) < 36) {

            double angle = Math.atan2(dy, dx);

            double speed = Math.min(
                    12,
                    Math.hypot(room.vx, room.vy) * 1.05
            );

            room.vx = Math.cos(angle) * speed;
            room.vy = Math.sin(angle) * speed;

            room.puckX = px + Math.cos(angle) * 37;
            room.puckY = py + Math.sin(angle) * 37;
        }
    }

    private void resetPuck(Room room, int direction) {

        room.puckX = WIDTH / 2.0;
        room.puckY = HEIGHT / 2.0;
        room.vx = 5.5 * direction;
        room.vy = Math.random() * 4 - 2;
    }

    private void broadcastState(Room room) {

        try {
            String json = mapper.writeValueAsString(Map.of(
                    "type", "STATE",
                    "puck", Map.of("x", room.puckX, "y", room.puckY),
                    "p1", Map.of("x", room.p1x, "y", room.p1y),
                    "p2", Map.of("x", room.p2x, "y", room.p2y),
                    "score", new int[]{room.score1, room.score2}
            ));

            TextMessage textMessage = new TextMessage(json);

            if (room.p1 != null && room.p1.isOpen()) {
                room.p1.sendMessage(textMessage);
            }

            if (room.p2 != null && room.p2.isOpen()) {
                room.p2.sendMessage(textMessage);
            }

        } catch (IOException e) {
            System.out.println(
                    "Error broadcasting game state: " + e.getMessage()
            );
        }
    }

    private void send(WebSocketSession session, Object data) {

        try {
            if (session != null && session.isOpen()) {
                session.sendMessage(new TextMessage(
                        mapper.writeValueAsString(data)
                ));
            }

        } catch (IOException e) {
            System.out.println(
                    "Message sending failed: " + e.getMessage()
            );
        }
    }

    @Override
    public void afterConnectionClosed(
            WebSocketSession session,
            CloseStatus status) {

        // Remove room membership first
        leaveRoom(session);

        String email = sessionEmails.remove(session.getId());

        connectedPlayers.remove(session.getId());
        connectedPlayerNames.remove(session.getId());
        watchedRooms.remove(session.getId());

        if (email != null) {
            emailSessions.remove(email, session.getId());
        }

        System.out.println("Player disconnected: " + session.getId());

        broadcastOnlinePlayers();
    }
}

