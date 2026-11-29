import express from "express";
import { generateTestCases } from "./testGenerator.js";
 
const app = express();
const PORT = 3000;
 
// Middleware
app.use(express.json());
app.use(express.static("public"));
 
// API endpoint
app.post("/api/generate", async (req, res) => {
    try {
        const { requirement, scenarioType } = req.body;
 
        if (!requirement || !requirement.trim()) {
            res.status(400).json({
                error: "Please enter a requirement"
            });
            return;
        }
 
        const prompt = `${requirement}
Scenario type: ${scenarioType || "All"}`;
 
        const result = await generateTestCases(prompt);
 
        res.json({
            success: true,
            result: result
        });
 
    } catch (error) {
        console.error("Error:", error);
 
        res.status(500).json({
            error: "Failed to generate test cases"
        });
    }
});
 
// Start server
app.listen(PORT, () => {
    console.log(`AI QA Tool running at http://localhost:${PORT}`);
});
 