const express = require("express");
const router = express.Router();
const ChatMessage = require('../../modals/chatMessage'); // Path to your schema

const message =  async (req, res) => {
    try {
        // Assume req.user.id comes from your auth middleware
        const myId = req.user.id; 
        const { otherUserId } = req.params;

        const messages = await ChatMessage.find({
            $or: [
                { senderId: myId, receiverId: otherUserId },
                { senderId: otherUserId, receiverId: myId }
            ]
        }).sort({ createdAt: 1 }); // Sort by time (oldest to newest)

        res.status(200).json({ data: messages });
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch messages" });
    }
}

module.exports = message