 
import express from "express";
import ExcelJS from "exceljs";
 
import {
  generateTestCases,
  type TestCase
} from "./testGenerator.js";
 
const app = express();
const PORT = Number(process.env.PORT) || 3000;
 
// Middleware
app.use(express.json({ limit: "10mb" }));
app.use(express.static("public"));
 
// API 1: Generate test cases
app.post("/api/generate", async (req, res) => {
 
  try {
 
    const { requirement, scenarioType } = req.body;
 
    if (
      typeof requirement !== "string" ||
      !requirement.trim()
    ) {
      res.status(400).json({
        success: false,
        error: "Please enter a valid requirement."
      });
      return;
    }
 
    const prompt = `
Requirement: ${requirement}
 
Scenario type: ${scenarioType || "All"}
`;
 
    console.log("Generating test cases...");
 
    const testCases = await generateTestCases(prompt);
 
    console.log(`Generated ${testCases.length} test cases.`);
 
    res.status(200).json({
      success: true,
      testCases
    });
 
  } catch (error) {
 
    console.error("Generation error:", error);
 
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: error instanceof Error
          ? error.message
          : "Failed to generate test cases."
      });
    }
 
  }
 
});
 
// API 2: Export test cases to Excel
app.post("/api/export-excel", async (req, res) => {
 
  try {
 
    const testCases = req.body.testCases as TestCase[];
 
    if (
      !Array.isArray(testCases) ||
      testCases.length === 0
    ) {
      res.status(400).json({
        success: false,
        error: "No test cases available for Excel export."
      });
      return;
    }
 
    const workbook = new ExcelJS.Workbook();
 
    workbook.creator = "AI QA Assistant";
    workbook.created = new Date();
 
    // Summary worksheet
    const summary = workbook.addWorksheet("Summary");
 
    summary.columns = [
      { header: "Metric", key: "metric", width: 28 },
      { header: "Value", key: "value", width: 25 }
    ];
 
    summary.addRows([
      {
        metric: "Total Test Cases",
        value: testCases.length
      },
      {
        metric: "High Priority",
        value: testCases.filter(tc => tc.priority === "High").length
      },
      {
        metric: "Medium Priority",
        value: testCases.filter(tc => tc.priority === "Medium").length
      },
      {
        metric: "Low Priority",
        value: testCases.filter(tc => tc.priority === "Low").length
      },
      {
        metric: "Not Executed",
        value: testCases.filter(tc => tc.executionStatus === "Not Executed").length
      },
      {
        metric: "Generated On",
        value: new Date().toLocaleString()
      }
    ]);
 
    summary.getRow(1).font = {
      bold: true,
      color: { argb: "FFFFFFFF" }
    };
 
    summary.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF007A53" }
    };
 
    // Test Cases worksheet
    const worksheet = workbook.addWorksheet("Test Cases");
 
    worksheet.columns = [
      { header: "Test Case ID", key: "testCaseId", width: 16 },
      { header: "Module", key: "module", width: 18 },
      { header: "Test Scenario", key: "testScenario", width: 35 },
      { header: "Preconditions", key: "preconditions", width: 30 },
      { header: "Test Steps", key: "testSteps", width: 45 },
      { header: "Test Data", key: "testData", width: 28 },
      { header: "Expected Result", key: "expectedResult", width: 35 },
      { header: "Actual Result", key: "actualResult", width: 35 },
      { header: "Priority", key: "priority", width: 14 },
      { header: "Severity", key: "severity", width: 14 },
      { header: "Test Type", key: "testType", width: 18 },
      { header: "Execution Status", key: "executionStatus", width: 20 },
      { header: "Comments", key: "comments", width: 28 }
    ];
 
    worksheet.addRows(testCases);
 
    // Header formatting
    const header = worksheet.getRow(1);
 
    header.height = 30;
 
    header.font = {
      bold: true,
      color: { argb: "FFFFFFFF" },
      size: 11
    };
 
    header.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF007A53" }
    };
 
    header.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true
    };
 
    // Row formatting
    worksheet.eachRow((row, rowNumber) => {
 
      if (rowNumber > 1) {
 
        row.alignment = {
          vertical: "top",
          wrapText: true
        };
 
        row.height = 45;
 
      }
 
    });
 
    // Filter and freeze header
    worksheet.autoFilter = {
      from: "A1",
      to: "M1"
    };
 
    worksheet.views = [
      {
        state: "frozen",
        ySplit: 1
      }
    ];
 
    // Priority dropdown
    const lastRow = testCases.length + 1;
 
    // worksheet.dataValidations.add(`I2:I${lastRow}`, {
    //   type: "list",
    //   allowBlank: true,
    //   formulae: ['"High,Medium,Low"']
    // });
 
    // // Severity dropdown
    // worksheet.dataValidations.add(`J2:J${lastRow}`, {
    //   type: "list",
    //   allowBlank: true,
    //   formulae: ['"Critical,Major,Minor"']
    // });
 
    // // Execution status dropdown
    // worksheet.dataValidations.add(`L2:L${lastRow}`, {
    //   type: "list",
    //   allowBlank: true,
    //   formulae: ['"Not Executed,Pass,Fail,Blocked"']
    // });
 
    // Excel response headers
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
 
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="AI_QA_Test_Cases.xlsx"'
    );
 
    await workbook.xlsx.write(res);
    res.end();
 
    console.log("Excel generated successfully.");
 
  } catch (error) {
 
    console.error("Excel export error:", error);
 
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: "Failed to generate Excel file."
      });
    } else {
      res.end();
    }
 
  }
 
});
 
// Start server
app.listen(PORT, () => {
  console.log(`AI QA Tool running at http://localhost:${PORT}`);
});
 