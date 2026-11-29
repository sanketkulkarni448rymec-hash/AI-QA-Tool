
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// 1. Read Gemini API key
const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error(
    "GEMINI_API_KEY is missing in your .env file"
  );
}

// 2. Initialize Gemini
const ai = new GoogleGenAI({
  apiKey: apiKey,
});

// 3. Generate QA test cases
export async function generateTestCases(
  requirement: string
): Promise<string> {

  if (!requirement || !requirement.trim()) {
    throw new Error("Please enter a valid requirement.");
  }

  // 4. Retry logic
  for (let attempt = 1; attempt <= 3; attempt++) {

    try {
      console.log(`Gemini request attempt ${attempt}...`);

      // 5. Call Gemini API
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",

        contents: `
You are a Senior Software QA Engineer.

Analyze the following software requirement:

${requirement}

Generate comprehensive software test cases.

Include the following test categories:

1. Positive Test Cases
2. Negative Test Cases
3. Boundary Value Test Cases
4. Functional Test Cases
5. Validation Test Cases
6. UI Test Cases

For every test case provide:

- Test Case ID
- Test Scenario
- Preconditions
- Test Steps
- Test Data
- Expected Result
- Actual Result (leave blank)
- Priority (High, Medium, Low)
- Severity (Critical, Major, Minor)
- Test Type

Return the output in a clear, structured table.

Generate meaningful test cases without duplicating scenarios.
`
      });

      // 6. Return AI response
      const result = response.text;

      if (!result) {
        throw new Error("Gemini returned an empty response.");
      }

      console.log("Test cases generated successfully!");

      return result;

    } catch (error: unknown) {

      const status = (
        error as { status?: number }
      ).status;

      console.error("Gemini API error:", error);

      // Retry only temporary errors
      const retryable = [429, 500, 502, 503, 504];

      if (!retryable.includes(status ?? 0)) {
        throw error;
      }

      if (attempt === 3) {
        throw new Error(
          "Gemini is currently unavailable. Please try again later."
        );
      }

      console.log("Gemini is busy. Retrying in 5 seconds...");

      await new Promise(resolve =>
        setTimeout(resolve, 5000)
      );
    }
  }

  throw new Error("Unable to generate test cases.");
}
