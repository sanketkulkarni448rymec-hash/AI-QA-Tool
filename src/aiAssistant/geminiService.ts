
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in your .env file");
}

const ai = new GoogleGenAI({ apiKey });

export interface ChatMessage {
    role: "user" | "model";
    text: string;
}

export async function generateAssistantResponse(
    conversation: ChatMessage[]
): Promise<string> {

    if (!conversation || conversation.length === 0) {
        throw new Error("Conversation cannot be empty");
    }

    const contents = conversation.map((message) => ({
        role: message.role,
        parts: [{ text: message.text }]
    }));

    const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents,
        config: {
            systemInstruction: `
You are QualiAI Co-Pilot, an intelligent AI assistant.

Help users with general questions, software testing,
QA, test case generation, coding, debugging, API testing,
automation testing and manual testing.

Be friendly, professional, accurate and clear.
Provide practical examples and step-by-step guidance.
Never claim to have executed code unless you actually have.
`
        }
    });

    const answer = response.text;

    if (!answer) {
        throw new Error("Gemini returned an empty response");
    }

    return answer;
}
