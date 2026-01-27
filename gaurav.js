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

// 1. GET CURRENT USER

app.get("/api/chat/users/me", async (req, res) => {
    const user = getUserFromToken(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    try {
        const userData = await User.findById(user._id).select("-password");
        res.json({ data: userData });
    } catch (err) {
        res.status(500).json({ error: "Server error" });
    }
});

// 2. FETCH CONVERSATIONS
app.get("/api/conversations", async (req, res) => {
    const user = getUserFromToken(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    const {typeId} = req.query

    try {
        const myId = new mongoose.Types.ObjectId(user._id);
        
        // 1. Added .lean() to get plain JavaScript objects instead of Mongoose Documents
        const conversations = await Conversation.find({ participants: myId })
            .populate({
                path: "participants",
                select: "firstName lastName email avatarUrl",
                model: User
            })
            .sort({ lastMessageAt: -1 })
            .lean(); 

        const chattedContacts = conversations.map(conv => {
            const participant = conv.participants.find(p => String(p._id) !== String(myId));
            
            if (!participant) return null;

            // 2. Spread participant details and inject leadId from the conversation
            return {
                ...participant,
                leadId: conv.leadId 
            };
        }).filter(Boolean);

        res.json({ data: chattedContacts });
    } catch (err) {
        res.status(500).json({ error: "Internal Server Error" });
    }
});


// 3. FETCH MESSAGES
app.get("/api/messages/:otherUserId", async (req, res) => {
    const user = getUserFromToken(req);
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    try {
        const myId = String(user._id);
        const otherId = String(req.params.otherUserId);

        const messages = await ChatMessage.find({
            $or: [
                { senderId: myId, receiverId: otherId },
                { senderId: otherId, receiverId: myId }
            ]
        }).sort({ createdAt: 1 });

        res.json({ data: messages });
    } catch (err) {
        res.status(500).json({ error: "Internal Server Error" });
    }
});

// 4. INITIATE CONTEXT (Lead-based chat)
// app.get("/api/chat/initiate-context/:contextId", async (req, res) => {
//     const user = getUserFromToken(req);
//     if (!user) return res.status(401).json({ error: "Unauthorized" });

//     try {
//         const myId = user._id;
//         const lead = await Lead.findById(req.params.contextId).populate({
//             path: "propertyId",
//             model: Property
//         });

//         if (!lead) return res.status(404).json({ error: "Context not found" });

//         const isBuyer = String(lead.userId) === String(myId);
//         const otherUserId = isBuyer ? lead.propertyId.vendorId : lead.userId;
//         const otherUser = await User.findById(otherUserId).select("firstName lastName avatarUrl email");

//         // CRITICAL FIX: Ensure returning _id, not id
//         res.json({ 
//             data: {
//                 _id: otherUser._id,
//                 firstName: otherUser.firstName,
//                 lastName: otherUser.lastName,
//                 email: otherUser.email,
//                 avatarUrl: otherUser.avatarUrl
//             } 
//         });
//     } catch (err) {
//         res.status(500).json({ error: "Internal Server Error" });
//     }
// });

app.get("/api/chat/initiate-context", async (req, res) => {
    // 1. Authenticate the User
    const user = getUserFromToken(req);
  
    if (!user) return res.status(401).json({ error: "Unauthorized" });
   

    try {
        const myId = String(user._id);
        const { type, typeId } = req.query; // e.g., ?type=lead
     

        let otherUserId = null;

        // 2. Handle 'Lead' Context
        if (type === 'lead' || !type) { // Defaulting to lead if no type provided
            const lead = await Lead.findById(typeId).populate({
                path: "propertyId",
                model: "Property" // Ensure this matches your exact Model name
            });
      

            if (lead) {
                const isLeadCreator = String(lead.userId) === myId;

                if (isLeadCreator) {
                    otherUserId = lead.propertyId?.vendorId;
                } else {
                    otherUserId = lead.userId;
                }
            }
        }

        // 3. Handle 'Property' Context (Direct inquiry)
        else if (type === 'property') {
            const property = await Property.findById(typeId);
            if (property) {
                // Direct property chat usually means buyer wants to talk to the vendor
                otherUserId = property.vendorId;
            }
        }

        // 4. Handle 'Support' Context
        else if (type === 'support') {
            const support = await Ticket.findOne({ ticketId: typeId });

            if (support) {
                // Now you can safely access the raisedBy ID
                otherUserId = support.raisedBy;
            } else {
                console.log("No ticket found with that ID");
            }
        }

        // 5. Validation Check
        if (!otherUserId) {
            return res.status(404).json({ error: "Target user or context not found" });
        }

        // Prevent chatting with yourself
        if (String(otherUserId) === myId) {
            return res.status(400).json({ error: "You cannot initiate a chat with yourself" });
        }

        // 6. Fetch Other User Details
        const otherUser = await User.findById(otherUserId).select("firstName lastName avatarUrl email");

        if (!otherUser) {
            return res.status(404).json({ error: "Recipient user no longer exists" });
        }

        // 7. Success Response
        res.json({
            success: true,
            data: {
                _id: otherUser._id,
                firstName: otherUser.firstName,
                lastName: otherUser.lastName,
                email: otherUser.email,
                avatarUrl: otherUser.avatarUrl,
                contextType: type || 'lead'
            }
        });

    } catch (err) {
        console.error("Initiate Context Error:", err.message);
        res.status(500).json({ error: "Internal Server Error" });
    }
});

// 5. WEBSOCKETS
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