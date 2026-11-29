import { generateTestCases } from "./testGenerator.js";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
 
async function main() {
  const rl = createInterface({
    input: stdin,
    output: stdout
  });
 
  try {
    const requirement = await rl.question(
      "Enter your test requirement: "
    );
 
    console.log("\nGenerating AI Test Cases...\n");
 
    const result = await generateTestCases(requirement);
 
    console.log(result);
 
  } catch (error) {
    console.error("Error:", error);
  } finally {
    rl.close();
  }
}
 
main();