 
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
 
dotenv.config();
 
const apiKey = process.env.GEMINI_API_KEY;
 
if (!apiKey) {
  throw new Error("GEMINI_API_KEY is missing in your .env file");
}
 
const ai = new GoogleGenAI({ apiKey });
 
export interface TestCase {
  testCaseId: string;
  module: string;
  testScenario: string;
  preconditions: string;
  testSteps: string;
  testData: string;
  expectedResult: string;
  actualResult: string;
  priority: string;
  severity: string;
  testType: string;
  executionStatus: string;
  comments: string;
}
 
export async function generateTestCases(
  requirement: string
): Promise<TestCase[]> {
  if (!requirement?.trim()) {
    throw new Error("Please enter a valid requirement.");
  }
 
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      console.log(`Gemini request attempt ${attempt}...`);
 
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: `
You are a Senior Software QA Engineer.
 
Analyze this software requirement:
${requirement}
 
Generate comprehensive test cases covering:
1. Positive scenarios
2. Negative scenarios
3. Boundary value scenarios
4. Functional scenarios
5. Validation scenarios
6. UI scenarios
 
Return ONLY a valid JSON array. Do not include Markdown or code fences.
 
Each object must contain these exact fields:
testCaseId, module, testScenario, preconditions,
testSteps, testData, expectedResult, actualResult,
priority, severity, testType, executionStatus, comments.
 
Rules:
- actualResult must be an empty string.
- executionStatus must be "Not Executed".
- priority must be High, Medium, or Low.
- severity must be Critical, Major, or Minor.
- testSteps must be a readable numbered string.
- Do not duplicate scenarios.
- Generate meaningful and practical test cases.
`
      });
 
      const result = response.text;
 
      if (!result) {
        throw new Error("Gemini returned an empty response.");
      }
 
      const cleanedResult = result
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();
 
      const testCases: unknown = JSON.parse(cleanedResult);
 
      if (!Array.isArray(testCases) || testCases.length === 0) {
        throw new Error("Gemini did not return a valid test case array.");
      }
 
      const requiredFields: (keyof TestCase)[] = [
        "testCaseId",
        "module",
        "testScenario",
        "preconditions",
        "testSteps",
        "testData",
        "expectedResult",
        "actualResult",
        "priority",
        "severity",
        "testType",
        "executionStatus",
        "comments"
      ];
 
      const validatedCases = testCases.map((item, index) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
          throw new Error(`Invalid test case at position ${index + 1}.`);
        }
 
        const record = item as Record<string, unknown>;
 
        for (const field of requiredFields) {
          if (record[field] === undefined || record[field] === null) {
            throw new Error(
              `Test case ${index + 1} is missing field: ${field}`
            );
          }
        }
 
        const normalized: Record<string, string> = {};
 
        for (const field of requiredFields) {
          normalized[field] = String(record[field]);
        }
 
        return normalized as unknown as TestCase;
      });
 
      console.log("Test cases generated successfully!");
 
      return validatedCases;
 
    } catch (error: unknown) {
      console.error("Gemini API error:", error);
 
      const status = (error as { status?: number }).status;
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
 
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
 
  throw new Error("Unable to generate test cases.");
}
 