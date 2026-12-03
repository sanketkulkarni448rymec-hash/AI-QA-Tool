
import express, { Request, Response, NextFunction } from "express";
import ExcelJS from "exceljs";
import multer from "multer";
import cors from "cors";
import path from "node:path";

import {
    mkdirSync,
    existsSync,
    readFileSync,
    writeFileSync,
    unlinkSync
} from "node:fs";

import { randomUUID } from "node:crypto";

import {
    Document,
    Packer,
    Paragraph,
    TextRun,
    ImageRun,
    HeadingLevel
} from "docx";

import sharp from "sharp";

import { generateTestCases } from "./testGenerator.js";
import chatRoutes from "./src/aiAssistant/chatRoutes.js";
import authRoutes from "./src/auth/authRoutes.js";


// ==================================================
// 1. SERVER CONFIGURATION
// ==================================================

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "10mb" }));

// Authentication routes
app.use("/api/auth", authRoutes);

// AI Co-Pilot routes
app.use("/api/chat", chatRoutes);

app.use(cors({
    origin: [
        "http://127.0.0.1:5500",
        "http://localhost:5500"
    ]
}));

app.use(express.static(path.join(process.cwd(), "public")));


// ==================================================
// 2. EVIDENCE STORAGE CONFIGURATION
// ==================================================

const evidenceDirectory = path.join(
    process.cwd(),
    "uploads",
    "evidence"
);

const metadataFile = path.join(
    evidenceDirectory,
    "evidence.json"
);

if (!existsSync(evidenceDirectory)) {
    mkdirSync(evidenceDirectory, { recursive: true });
}

if (!existsSync(metadataFile)) {
    writeFileSync(metadataFile, "[]", "utf-8");
}


// ==================================================
// 3. EVIDENCE DATA TYPES
// ==================================================

interface EvidenceFile {
    originalName: string;
    storedName: string;
    size: number;
    description?: string;
}

interface EvidenceRecord {
    evidenceId: string;
    evidenceTitle: string;
    testCaseId: string;
    evidenceDescription: string;
    uploadedAt: string;
    files: EvidenceFile[];
}


// ==================================================
// 4. METADATA HELPERS
// ==================================================

function readEvidence(): EvidenceRecord[] {
    try {
        const content = readFileSync(metadataFile, "utf-8");
        return JSON.parse(content) as EvidenceRecord[];
    } catch (error) {
        console.error("Unable to read evidence metadata:", error);
        return [];
    }
}

function saveEvidence(records: EvidenceRecord[]): void {
    writeFileSync(
        metadataFile,
        JSON.stringify(records, null, 2),
        "utf-8"
    );
}


// ==================================================
// 5. ROUTE PARAMETER HELPER
// ==================================================

function getRouteParam(
    value: string | string[] | undefined
): string {
    return Array.isArray(value)
        ? value[0] ?? ""
        : value ?? "";
}


// ==================================================
// 6. FILE UPLOAD CONFIGURATION
// ==================================================

const MAX_FILES = 10;
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const allowedExtensions = [
    ".png",
    ".jpg",
    ".jpeg",
    ".webp",
    ".gif",
    ".pdf",
    ".txt",
    ".log",
    ".csv",
    ".doc",
    ".docx",
    ".mp4"
];

const storage = multer.diskStorage({
    destination: (_req, _file, callback) => {
        callback(null, evidenceDirectory);
    },

    filename: (_req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();

        callback(null, `${randomUUID()}${extension}`);
    }
});

const upload = multer({
    storage,

    limits: {
        fileSize: MAX_FILE_SIZE,
        files: MAX_FILES
    },

    fileFilter: (_req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();

        if (!allowedExtensions.includes(extension)) {
            callback(new Error("Unsupported file type."));
            return;
        }

        callback(null, true);
    }
});


// ==================================================
// 7. TEST CASE GENERATION API
// ==================================================

app.post(
    "/api/generate",
    async (req: Request, res: Response) => {
        try {
            const { requirement } = req.body;

            if (!requirement || !String(requirement).trim()) {
                res.status(400).json({
                    success: false,
                    message: "Please provide a requirement."
                });
                return;
            }

            // Keep the existing one-argument API call.
            const testCases = await generateTestCases(
                String(requirement)
            );

            res.json({
                success: true,
                testCases
            });

        } catch (error) {
            console.error("Test case generation error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to generate test cases."
            });
        }
    }
);


// ==================================================
// 8. EXPORT ALL TEST CASES TO EXCEL
// ==================================================

app.post(
    "/api/export-excel",
    async (req: Request, res: Response) => {
        try {
            const { testCases } = req.body;

            if (!Array.isArray(testCases) || testCases.length === 0) {
                res.status(400).json({
                    success: false,
                    message: "No test cases available for export."
                });
                return;
            }

            const workbook = new ExcelJS.Workbook();
            const worksheet = workbook.addWorksheet("Test Cases");

            // Collect fields from every test case.
            const allKeys = Array.from(
                new Set(
                    testCases.flatMap(testCase =>
                        testCase && typeof testCase === "object"
                            ? Object.keys(testCase)
                            : []
                    )
                )
            );

            if (allKeys.length === 0) {
                res.status(400).json({
                    success: false,
                    message: "Test cases do not contain exportable fields."
                });
                return;
            }

            worksheet.columns = allKeys.map(key => ({
                header: key,
                key,
                width: 25
            }));

            // Export every test case.
            testCases.forEach(testCase => {
                const row: Record<string, unknown> = {};

                allKeys.forEach(key => {
                    const value = testCase?.[key];

                    row[key] =
                        value !== null && typeof value === "object"
                            ? JSON.stringify(value)
                            : value ?? "";
                });

                worksheet.addRow(row);
            });

            worksheet.getRow(1).font = {
                bold: true
            };

            worksheet.getRow(1).alignment = {
                vertical: "middle",
                horizontal: "center"
            };

            worksheet.views = [
                { state: "frozen", ySplit: 1 }
            ];

            const buffer = await workbook.xlsx.writeBuffer();

            res.setHeader(
                "Content-Type",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            );

            res.setHeader(
                "Content-Disposition",
                "attachment; filename=All-Test-Cases.xlsx"
            );

            res.send(Buffer.from(buffer));

        } catch (error) {
            console.error("Excel export error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to export Excel file."
            });
        }
    }
);


// ==================================================
// 9. UPLOAD EVIDENCE API
// ==================================================

app.post(
    "/api/evidence/upload",
    upload.array("evidenceFiles", MAX_FILES),
    (req: Request, res: Response) => {
        const uploadedFiles =
            (req.files as Express.Multer.File[]) || [];

        try {
            const {
                evidenceTitle,
                testCaseId,
                evidenceDescription
            } = req.body;

            if (!evidenceTitle || !String(evidenceTitle).trim() ||
                !testCaseId || !String(testCaseId).trim()) {

                uploadedFiles.forEach(file => {
                    if (existsSync(file.path)) {
                        unlinkSync(file.path);
                    }
                });

                res.status(400).json({
                    success: false,
                    message: "Evidence Title and Test Case ID are required."
                });
                return;
            }

            if (uploadedFiles.length === 0) {
                res.status(400).json({
                    success: false,
                    message: "Please upload at least one file."
                });
                return;
            }

            // Read individual file descriptions from FormData.
            let fileDescriptions: string[] = [];

            try {
                const parsed = JSON.parse(
                    req.body.fileDescriptions ?? "[]"
                );

                if (Array.isArray(parsed)) {
                    fileDescriptions = parsed.map(value =>
                        String(value ?? "").trim()
                    );
                }
            } catch {
                fileDescriptions = [];
            }

            // Require one description for each uploaded file.
            if (
                fileDescriptions.length !== uploadedFiles.length ||
                fileDescriptions.some(description => !description)
            ) {
                uploadedFiles.forEach(file => {
                    if (existsSync(file.path)) {
                        unlinkSync(file.path);
                    }
                });

                res.status(400).json({
                    success: false,
                    message: "Please provide a description for every uploaded file."
                });
                return;
            }

            const evidenceFiles: EvidenceFile[] =
                uploadedFiles.map((file, index) => ({
                    originalName: file.originalname,
                    storedName: file.filename,
                    size: file.size,
                    description: fileDescriptions[index]
                }));

            const newEvidence: EvidenceRecord = {
                evidenceId: randomUUID(),
                evidenceTitle: String(evidenceTitle).trim(),
                testCaseId: String(testCaseId).trim(),
                evidenceDescription: String(
                    evidenceDescription || ""
                ).trim(),
                uploadedAt: new Date().toISOString(),
                files: evidenceFiles
            };

            const records = readEvidence();

            records.push(newEvidence);

            saveEvidence(records);

            res.status(201).json({
                success: true,
                message: "Evidence uploaded successfully.",
                evidence: newEvidence
            });

        } catch (error) {
            console.error("Evidence upload error:", error);

            uploadedFiles.forEach(file => {
                if (existsSync(file.path)) {
                    unlinkSync(file.path);
                }
            });

            res.status(500).json({
                success: false,
                message: "Evidence upload failed."
            });
        }
    }
);


// ==================================================
// 10. GET ALL EVIDENCE RECORDS
// ==================================================

app.get(
    "/api/evidence",
    (_req: Request, res: Response) => {
        try {
            const evidence = readEvidence();

            res.json({
                success: true,
                totalRecords: evidence.length,
                evidence
            });

        } catch (error) {
            console.error("Evidence retrieval error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to retrieve evidence."
            });
        }
    }
);


// ==================================================
// 11. FIND EVIDENCE FILE
// ==================================================

function findEvidenceFile(
    evidenceId: string,
    storedName: string
) {
    const records = readEvidence();

    const record = records.find(
        item => item.evidenceId === evidenceId
    );

    if (!record) {
        return null;
    }

    const safeStoredName = path.basename(storedName);

    if (safeStoredName !== storedName) {
        return null;
    }

    const file = record.files.find(
        item => item.storedName === safeStoredName
    );

    if (!file) {
        return null;
    }

    const filePath = path.join(
        evidenceDirectory,
        safeStoredName
    );

    return {
        records,
        record,
        file,
        filePath
    };
}


// ==================================================
// 12. VIEW EVIDENCE FILE
// ==================================================

app.get(
    "/api/evidence/:evidenceId/files/:storedName/view",
    (req: Request, res: Response) => {
        try {
            const evidenceId = getRouteParam(req.params.evidenceId);
            const storedName = getRouteParam(req.params.storedName);

            const result = findEvidenceFile(
                evidenceId,
                storedName
            );

            if (!result || !existsSync(result.filePath)) {
                res.status(404).json({
                    success: false,
                    message: "Evidence file not found."
                });
                return;
            }

            const extension = path.extname(
                result.filePath
            ).toLowerCase();

            const supportedViewExtensions = [
                ".png",
                ".jpg",
                ".jpeg",
                ".webp",
                ".gif",
                ".pdf",
                ".txt",
                ".log",
                ".csv",
                ".mp4"
            ];

            if (!supportedViewExtensions.includes(extension)) {
                res.status(400).json({
                    success: false,
                    message: "Preview is not supported for this file type. Please download the file."
                });
                return;
            }

            res.type(extension);
            res.sendFile(result.filePath);

        } catch (error) {
            console.error("Evidence view error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to view evidence file."
            });
        }
    }
);


// ==================================================
// 13. DOWNLOAD INDIVIDUAL EVIDENCE FILE
// ==================================================

app.get(
    "/api/evidence/:evidenceId/files/:storedName/download",
    (req: Request, res: Response) => {
        try {
            const evidenceId = getRouteParam(req.params.evidenceId);
            const storedName = getRouteParam(req.params.storedName);

            const result = findEvidenceFile(
                evidenceId,
                storedName
            );

            if (!result || !existsSync(result.filePath)) {
                res.status(404).json({
                    success: false,
                    message: "Evidence file not found."
                });
                return;
            }

            res.download(
                result.filePath,
                result.file.originalName
            );

        } catch (error) {
            console.error("Evidence download error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to download evidence file."
            });
        }
    }
);


// ==================================================
// 14. DELETE INDIVIDUAL EVIDENCE FILE
// ==================================================

app.delete(
    "/api/evidence/:evidenceId/files/:storedName",
    (req: Request, res: Response) => {
        try {
            const evidenceId = getRouteParam(req.params.evidenceId);
            const storedName = getRouteParam(req.params.storedName);

            const result = findEvidenceFile(
                evidenceId,
                storedName
            );

            if (!result) {
                res.status(404).json({
                    success: false,
                    message: "Evidence file not found."
                });
                return;
            }

            if (existsSync(result.filePath)) {
                unlinkSync(result.filePath);
            }

            result.record.files = result.record.files.filter(
                file => file.storedName !== result.file.storedName
            );

            saveEvidence(result.records);

            res.json({
                success: true,
                message: "Evidence file deleted successfully."
            });

        } catch (error) {
            console.error("Evidence deletion error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to delete evidence file."
            });
        }
    }
);


// ==================================================
// 15. DOWNLOAD ALL SCREENSHOTS AS WORD DOCUMENT
// ==================================================

app.get(
    "/api/evidence/:evidenceId/word",
    async (req: Request, res: Response) => {
        try {
            const evidenceId = getRouteParam(req.params.evidenceId);

            const records = readEvidence();

            const evidence = records.find(
                item => item.evidenceId === evidenceId
            );

            if (!evidence) {
                res.status(404).json({
                    success: false,
                    message: "Evidence record not found."
                });
                return;
            }

            const screenshotExtensions = [
                ".png",
                ".jpg",
                ".jpeg",
                ".webp",
                ".gif"
            ];

            const screenshots = evidence.files.filter(file => {
                const extension = path.extname(
                    file.storedName
                ).toLowerCase();

                return screenshotExtensions.includes(extension);
            });

            if (screenshots.length === 0) {
                res.status(400).json({
                    success: false,
                    message: "No supported screenshots found in this evidence record. Images are required for the Word report."
                });
                return;
            }

            const documentChildren: Paragraph[] = [];

            // DOCUMENT TITLE

            documentChildren.push(
                new Paragraph({
                    text: "Evidence Report",
                    heading: HeadingLevel.TITLE
                })
            );

            // EVIDENCE DETAILS

            documentChildren.push(
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "Evidence Title: ",
                            bold: true
                        }),
                        new TextRun(evidence.evidenceTitle)
                    ]
                })
            );

            documentChildren.push(
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "Test Case ID: ",
                            bold: true
                        }),
                        new TextRun(evidence.testCaseId)
                    ]
                })
            );

            documentChildren.push(
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "Overall Description: ",
                            bold: true
                        }),
                        new TextRun(
                            evidence.evidenceDescription || "-"
                        )
                    ]
                })
            );

            documentChildren.push(
                new Paragraph({
                    children: [
                        new TextRun({
                            text: "Uploaded At: ",
                            bold: true
                        }),
                        new TextRun(evidence.uploadedAt)
                    ]
                })
            );

            documentChildren.push(
                new Paragraph({
                    text: "Attached Screenshots",
                    heading: HeadingLevel.HEADING_1
                })
            );

            let includedCount = 0;

            // ADD EACH SCREENSHOT AND ITS DESCRIPTION

            for (const screenshot of screenshots) {
                const imagePath = path.join(
                    evidenceDirectory,
                    screenshot.storedName
                );

                try {
                    if (!existsSync(imagePath)) {
                        documentChildren.push(
                            new Paragraph({
                                children: [
                                    new TextRun({
                                        text: `File not found: ${screenshot.originalName}`,
                                        color: "FF0000"
                                    })
                                ]
                            })
                        );

                        continue;
                    }

                    const originalBuffer = readFileSync(imagePath);

                    const processedImage = await sharp(
                        originalBuffer,
                        { animated: false }
                    )
                        .rotate()
                        .resize({
                            width: 550,
                            height: 700,
                            fit: "inside",
                            withoutEnlargement: true
                        })
                        .png()
                        .toBuffer({
                            resolveWithObject: true
                        });

                    const pngBuffer = processedImage.data;
                    const info = processedImage.info;

                    // Screenshot filename

                    documentChildren.push(
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: screenshot.originalName,
                                    bold: true,
                                    size: 24
                                })
                            ]
                        })
                    );

                    // Individual screenshot description

                    documentChildren.push(
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: "Description: ",
                                    bold: true
                                }),
                                new TextRun(
                                    screenshot.description ||
                                    "No description provided."
                                )
                            ]
                        })
                    );

                    // Screenshot image

                    documentChildren.push(
                        new Paragraph({
                            children: [
                                new ImageRun({
                                    type: "png",
                                    data: pngBuffer,
                                    transformation: {
                                        width: info.width,
                                        height: info.height
                                    }
                                })
                            ]
                        })
                    );

                    // Space after screenshot

                    documentChildren.push(
                        new Paragraph({
                            text: ""
                        })
                    );

                    includedCount++;

                } catch (imageError) {
                    console.error(
                        `Unable to process ${screenshot.originalName}:`,
                        imageError
                    );

                    documentChildren.push(
                        new Paragraph({
                            children: [
                                new TextRun({
                                    text: `Unable to include image: ${screenshot.originalName}`,
                                    color: "FF0000"
                                })
                            ]
                        })
                    );
                }
            }

            if (includedCount === 0) {
                res.status(400).json({
                    success: false,
                    message: "Unable to process any screenshots for the Word document."
                });
                return;
            }

            // CREATE WORD DOCUMENT

            const wordDocument = new Document({
                sections: [
                    {
                        children: documentChildren
                    }
                ]
            });

            const buffer = await Packer.toBuffer(wordDocument);

            res.setHeader(
                "Content-Type",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            );

            res.setHeader(
                "Content-Disposition",
                `attachment; filename="Evidence-${evidence.evidenceId}.docx"`
            );

            res.send(buffer);

        } catch (error) {
            console.error("Word document generation error:", error);

            res.status(500).json({
                success: false,
                message: "Unable to generate Word document."
            });
        }
    }
);


// ==================================================
// 16. MULTER ERROR HANDLER
// ==================================================

app.use((
    error: Error,
    _req: Request,
    res: Response,
    _next: NextFunction
) => {
    console.error("Server error:", error);

    if (error instanceof multer.MulterError) {
        const message =
            error.code === "LIMIT_FILE_SIZE"
                ? "Each file must be 10 MB or smaller."
                : error.code === "LIMIT_FILE_COUNT"
                    ? "You can upload a maximum of 10 files at a time."
                    : error.message;

        res.status(400).json({
            success: false,
            message
        });
        return;
    }

    res.status(400).json({
        success: false,
        message: error.message || "Request failed."
    });
});


// ==================================================
// 17. START SERVER
// ==================================================

app.listen(PORT, () => {
    console.log(`QualiAI running at http://localhost:${PORT}`);
});
