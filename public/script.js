 
const generateBtn = document.getElementById("generateBtn");
 
generateBtn.addEventListener("click", async function () {
 
    const requirement = document.getElementById("requirement").value;
    const scenarioType = document.getElementById("scenarioType").value;
    const result = document.getElementById("result");
 
    // Validate input
    if (!requirement.trim()) {
        result.innerText = "Please enter a requirement.";
        return;
    }
 
    try {
        // Show loading status
        generateBtn.disabled = true;
        generateBtn.innerText = "Generating...";
        result.innerText = "Connecting to Gemini AI...";
 
        // Send request to Express backend
        const response = await fetch("/api/generate", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                requirement: requirement,
                scenarioType: scenarioType
            })
        });
 
        // Read backend response
        const data = await response.json();
 
        // Handle errors
        if (!response.ok) {
            throw new Error(data.error || "Failed to generate test cases");
        }
 
        // Display generated test cases
        console.log("Gemini response:", data);
 
        if (data.result) {
            result.textContent = data.result;
            result.style.whiteSpace = "pre-wrap";
        } else {
            result.innerText = "Gemini returned an empty response.";
        }
 
    } catch (error) {
 
        console.error("Generation error:", error);
        result.innerText = "Error: " + error.message;
 
    } finally {
 
        // Restore button
        generateBtn.disabled = false;
        generateBtn.innerText = "Generate Test Cases";
 
    }
 
});
 