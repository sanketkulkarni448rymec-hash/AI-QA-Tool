 
const generateBtn = document.getElementById("generateBtn");
const downloadExcelBtn = document.getElementById("downloadExcelBtn");
const result = document.getElementById("result");
 
let generatedTestCases = [];
 
// Safely read a JSON response
async function readJsonResponse(response) {
  const responseText = await response.text();
 
  if (!responseText.trim()) {
    throw new Error(
      `Backend returned an empty response. HTTP Status: ${response.status}`
    );
  }
 
  try {
    return JSON.parse(responseText);
  } catch {
    throw new Error(
      `Backend returned invalid JSON. HTTP Status: ${response.status}. Response: ${responseText.substring(0, 300)}`
    );
  }
}
 
// Generate test cases
generateBtn.addEventListener("click", async function () {
 
  const requirement = document.getElementById("requirement").value;
  const scenarioType = document.getElementById("scenarioType").value;
 
  if (!requirement.trim()) {
    result.textContent = "Please enter a requirement.";
    downloadExcelBtn.style.display = "none";
    return;
  }
 
  try {
    generateBtn.disabled = true;
    generateBtn.textContent = "Generating...";
    downloadExcelBtn.style.display = "none";
 
    generatedTestCases = [];
 
    result.textContent = "Connecting to Gemini AI...";
 
    const response = await fetch("/api/generate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        requirement,
        scenarioType
      })
    });
 
    const data = await readJsonResponse(response);
 
    if (!response.ok) {
      throw new Error(data.error || "Failed to generate test cases.");
    }
 
    if (!Array.isArray(data.testCases)) {
      throw new Error("Backend did not return test cases in the expected format.");
    }
 
    if (data.testCases.length === 0) {
      throw new Error("Gemini returned no test cases.");
    }
 
    generatedTestCases = data.testCases;
 
    displayTestCases(generatedTestCases);
 
    downloadExcelBtn.style.display = "inline-block";
 
  } catch (error) {
    console.error("Generation error:", error);
    result.textContent = "Error: " + error.message;
 
  } finally {
    generateBtn.disabled = false;
    generateBtn.textContent = "Generate Test Cases";
  }
 
});
 
// Display generated test cases
function displayTestCases(testCases) {
 
  result.innerHTML = "";
 
  const heading = document.createElement("h3");
  heading.textContent = `Generated Test Cases (${testCases.length})`;
 
  result.appendChild(heading);
 
  const table = document.createElement("table");
 
  table.style.width = "100%";
  table.style.borderCollapse = "collapse";
 
  const headers = [
    "Test Case ID",
    "Module",
    "Test Scenario",
    "Priority",
    "Severity",
    "Test Type",
    "Expected Result"
  ];
 
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
 
  headers.forEach(headerText => {
 
    const th = document.createElement("th");
 
    th.textContent = headerText;
    th.style.padding = "10px";
    th.style.border = "1px solid #d5dcd8";
    th.style.backgroundColor = "#007A53";
    th.style.color = "#ffffff";
    th.style.textAlign = "left";
 
    headerRow.appendChild(th);
 
  });
 
  thead.appendChild(headerRow);
  table.appendChild(thead);
 
  const tbody = document.createElement("tbody");
 
  testCases.forEach(testCase => {
 
    const row = document.createElement("tr");
 
    const values = [
      testCase.testCaseId,
      testCase.module,
      testCase.testScenario,
      testCase.priority,
      testCase.severity,
      testCase.testType,
      testCase.expectedResult
    ];
 
    values.forEach(value => {
 
      const td = document.createElement("td");
 
      td.textContent = value ?? "";
      td.style.padding = "10px";
      td.style.border = "1px solid #d5dcd8";
      td.style.verticalAlign = "top";
 
      row.appendChild(td);
 
    });
 
    tbody.appendChild(row);
 
  });
 
  table.appendChild(tbody);
  result.appendChild(table);
 
}
 
// Download Excel
downloadExcelBtn.addEventListener("click", async function () {
 
  if (generatedTestCases.length === 0) {
    result.textContent = "Please generate test cases first.";
    return;
  }
 
  try {
 
    downloadExcelBtn.disabled = true;
    downloadExcelBtn.textContent = "Preparing Excel...";
 
    const response = await fetch("/api/export-excel", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        testCases: generatedTestCases
      })
    });
 
    if (!response.ok) {
      const responseText = await response.text();
 
      let errorMessage = "Excel download failed.";
 
      if (responseText.trim()) {
        try {
          const errorData = JSON.parse(responseText);
          errorMessage = errorData.error || errorMessage;
        } catch {
          errorMessage = responseText.substring(0, 300);
        }
      }
 
      throw new Error(errorMessage);
    }
 
    const blob = await response.blob();
 
    if (blob.size === 0) {
      throw new Error("The generated Excel file is empty.");
    }
 
    const url = window.URL.createObjectURL(blob);
 
    const link = document.createElement("a");
 
    link.href = url;
    link.download = "AI_QA_Test_Cases.xlsx";
 
    document.body.appendChild(link);
    link.click();
    link.remove();
 
    window.URL.revokeObjectURL(url);
 
  } catch (error) {
 
    console.error("Excel download error:", error);
    result.textContent += "\nExcel error: " + error.message;
 
  } finally {
 
    downloadExcelBtn.disabled = false;
    downloadExcelBtn.textContent = "Download Excel";
 
  }
 
});
 