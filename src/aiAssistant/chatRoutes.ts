
import express, { Request, Response } from "express";
import {
    generateAssistantResponse,
    ChatMessage
} from "./geminiService.js";

const router = express.Router();

// ==========================================
// AI CO-PILOT CHAT API
// ==========================================

router.post("/", async (req: Request, res: Response) => {

    try {
        const { messages } = req.body;

        if (!Array.isArray(messages) || messages.length === 0) {
            res.status(400).json({
                success: false,
                message: "Please provide a conversation."
            });
            return;
        }

        // Validate incoming messages
        const validMessages = messages.every(
            (message: any) =>
                message &&
                ["user", "model"].includes(message.role) &&
                typeof message.text === "string" &&
                message.text.trim().length > 0
        );

        if (!validMessages) {
            res.status(400).json({
                success: false,
                message: "Invalid message format."
            });
            return;
        }

        const conversation = messages as ChatMessage[];

        const reply = await generateAssistantResponse(conversation);

        res.json({
            success: true,
            reply
        });

    } catch (error) {

        console.error("AI Co-Pilot error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to generate a response. Please try again."
        });
    }
});

export default router;
