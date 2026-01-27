const express = require("express");
const http = require("http");
const { WebSocketServer } = require("ws");
const mongoose = require("mongoose");
const cookie = require("cookie");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const ChatMessage = require('./modals/chatMessage');
const Conversation = require('./modals/conversation');
const User = require('./modals/user');
const Lead = require('./modals/lead');
const Property = require('./modals/property');
const Ticket = require('./modals/ticket')

const app = express();
const server = http.createServer(app);

const JWT_SECRET = "your_jwt_secret_key_make_this_more_secure_in_production";
const MONGO_URI = "mongodb+srv://realstate_db_user:JLP0k8hxmVJLP0k8hxmVObQzC9ObQzC9@realstate.2jerwpo.mongodb.net/realStateData?retryWrites=true&w=majority&appName=realStateData";

mongoose.connect(MONGO_URI)
    .then(() => console.log("✅ MongoDB Connected"))
    .catch(err => console.error("❌ MongoDB Connection Error:", err));
// -----

app.use(cors({
    origin: "http://localhost:3000",
    credentials: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Cookie"]
}));
app.use(express.json());


const getUserFromToken = (req) => {
    try {
        const rawCookies = req.headers.cookie || "";
        const cookies = cookie.parse(rawCookies);
        const token = cookies["auth-token"];
        if (!token) return null;
        const decoded = jwt.verify(token, JWT_SECRET);
        // Normalize the ID to _id for consistency
        return { ...decoded, _id: decoded.id || decoded.userId || decoded._id };
    } catch (err) {
        return null;
    }
};

const url = require('url');

const { devNull } = require("os");

const wss = new WebSocketServer({ server });
const onlineUsers = new Map();

wss.on("connection", async (ws, req) => {
    // Variable to store the interval ID so we can clear it later
    let updateInterval;

    try {
        // 1. Parse Query Params from the WebSocket Handshake URL
        const { query } = url.parse(req.url, true);
        const type = query.type;  // 'lead', 'property', or 'support'
        const typeId = query.typeId;

        // 2. Validate the Context (Lead/Property/Support)
        if (type === 'lead') {
            const checkLead = await Lead.findById(typeId);
            if (!checkLead) return ws.close(1008, "Lead not found");
        }
        else if (type === 'property') {
            const checkProperty = await Property.findById(typeId);
            if (!checkProperty) return ws.close(1008, "Property not found");
        }
        else if (type === 'support') {
            const support = await Ticket.findById(typeId);
            if (!support) return ws.close(1008, "Ticket not found");
        }

        // 3. Authenticate User
        const user = getUserFromToken(req);
        if (!user) {
            ws.close(1008, "Unauthorized");
            return;
        }

        const myId = String(user.id);

        // Attach context to the socket object
        ws.contextType = type;
        ws.contextId = typeId;

        // Track online users
        onlineUsers.set(myId, ws);

        // --- START OF INTERVAL LOGIC ---
        // This sends an update to the client every 5 seconds
        updateInterval = setInterval(async () => {
            if (ws.readyState === WebSocket.OPEN) {
                try {
                    // Example: You could fetch unread counts or simple status here
                    ws.send(JSON.stringify({
                        type: "SERVER_UPDATE",
                        timestamp: new Date().toISOString(),
                        status: "active"
                    }));
                } catch (err) {
                    console.error("Error sending interval update:", err.message);
                }
            }
        }, 5000); 
        // --- END OF INTERVAL LOGIC ---

        // 4. Handle incoming messages
        ws.on("message", async (msg) => {
            try {
                const { receiverId, text } = JSON.parse(msg.toString());
                if (!receiverId || !text) return;

                // Find or create conversation
                let conv = await Conversation.findOne({
                    participants: { $all: [myId, receiverId] }
                });

                if (!conv) {
                    conv = await Conversation.create({
                        creatorId: myId,
                        recipientId: receiverId,
                        participants: [myId, receiverId],
                        leadId: type === 'lead' ? typeId : undefined,
                        propertyId: type === 'property' ? typeId : undefined,
                        supportId: type === 'support' ? typeId : undefined,
                        lastMessageAt: Date.now()
                    });
                }

                // Create message
                const messageData = {
                    conversationId: conv._id,
                    senderId: myId,
                    receiverId,
                    text,
                };

                if (ws.contextType === 'lead') messageData.leadId = ws.contextId;
                if (ws.contextType === 'property') messageData.propertyId = ws.contextId;
                if (ws.contextType === 'support') messageData.supportId = ws.contextId;

                const newMsg = await ChatMessage.create(messageData);

                // Update conversation meta
                await Conversation.findByIdAndUpdate(conv._id, {
                    lastMessageAt: Date.now(),
                    lastMessage: newMsg._id
                });

                // Send message to receiver if online
                const receiverSocket = onlineUsers.get(String(receiverId));
                if (receiverSocket && receiverSocket.readyState === WebSocket.OPEN) {
                    receiverSocket.send(JSON.stringify(newMsg));
                }
                
                // Send confirmation back to sender
                ws.send(JSON.stringify(newMsg));
            } catch (err) {
                console.error("Message Processing Error:", err.message);
            }
        });

        ws.on("close", () => {
            // CRITICAL: Stop the timer when user disconnects
            if (updateInterval) {
                clearInterval(updateInterval);
            }
            onlineUsers.delete(myId);
            console.log(`Connection closed for user ${myId}. Interval cleared.`);
        });

        ws.on("error", (error) => {
            console.error("WebSocket Error:", error);
            if (updateInterval) clearInterval(updateInterval);
        });

    } catch (err) {
        console.error("Connection Error:", err.message);
        if (updateInterval) clearInterval(updateInterval);
        ws.close(1011, "Internal Server Error");
    }
});

const PORT = 8080;
server.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});