
// ==================================================
// 1. API CONFIGURATION
// ==================================================

const API_BASE_URL =
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname === "localhost"
        ? "http://localhost:3000"
        : "";

const MAX_EVIDENCE_FILES = 10;


// ==================================================
// 2. TEST CASE GENERATOR ELEMENTS
// ==================================================

const requirementInput = document.getElementById("requirement");
const generateBtn = document.getElementById("generateBtn");
const downloadExcelBtn = document.getElementById("downloadExcelBtn");
const exportActions = document.getElementById("exportActions");
const result = document.getElementById("result");

window.generatedTestCases = [];


// ==================================================
// 3. EVIDENCE MANAGEMENT ELEMENTS
// ==================================================

const evidenceTitleInput = document.getElementById("evidenceTitle");
const testCaseIdInput = document.getElementById("testCaseId");
const evidenceDescriptionInput = document.getElementById("evidenceDescription");
const evidenceFileInput = document.getElementById("evidenceFile");

const selectedFilesDisplay = document.getElementById("selectedFiles");
const uploadEvidenceBtn = document.getElementById("uploadEvidenceBtn");
const evidenceResult = document.getElementById("evidenceResult");
const evidenceList = document.getElementById("evidenceList");
const refreshEvidenceBtn = document.getElementById("refreshEvidenceBtn");

let selectedFiles = [];


// ==================================================
// 4. COMMON HELPERS
// ==================================================

async function readJsonResponse(response) {
    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong.");
    }

    return data;
}


function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}


function formatFieldName(value) {
    return String(value)
        .replace(/([A-Z])/g, " $1")
        .replace(/[_-]/g, " ")
        .replace(/\b\w/g, character => character.toUpperCase());
}


function formatFieldValue(value) {
    if (value === null || value === undefined || value === "") {
        return "-";
    }

    if (typeof value === "boolean") {
        return value ? "Yes" : "No";
    }

    if (Array.isArray(value)) {
        return value.map(item => {
            if (typeof item === "object" && item !== null) {
                return Object.entries(item)
                    .map(([key, val]) =>
                        `${formatFieldName(key)}: ${String(val ?? "-")}`
                    )
                    .join(" | ");
            }

            return String(item);
        });
    }

    if (typeof value === "object") {
        return Object.entries(value)
            .map(([key, val]) =>
                `${formatFieldName(key)}: ${String(val ?? "-")}`
            )
            .join(" | ");
    }

    return String(value);
}


// ==================================================
// 5. SIDEBAR NAVIGATION
// ==================================================

const generatorNavBtn = document.getElementById("generatorNavBtn");
const evidenceNavBtn = document.getElementById("evidenceNavBtn");

const generatorSection = document.getElementById("generatorSection");
const evidenceSection = document.getElementById("evidenceSection");


function showSection(sectionName) {
    if (!generatorSection || !evidenceSection) return;

    generatorSection.style.display =
        sectionName === "generator" ? "block" : "none";

    evidenceSection.style.display =
        sectionName === "evidence" ? "block" : "none";

    generatorNavBtn?.classList.toggle(
        "active",
        sectionName === "generator"
    );

    evidenceNavBtn?.classList.toggle(
        "active",
        sectionName === "evidence"
    );

    if (sectionName === "evidence") {
        loadEvidence();
    }
}


generatorNavBtn?.addEventListener("click", () => {
    showSection("generator");
});

evidenceNavBtn?.addEventListener("click", () => {
    showSection("evidence");
});


// ==================================================
// 6. NORMALIZE AI TEST CASE RESPONSE
// ==================================================

function normalizeTestCases(data) {
    let testCases = data?.testCases ?? data;

    if (typeof testCases === "string") {
        try {
            testCases = JSON.parse(testCases);
        } catch {
            throw new Error("The AI returned an invalid test case response.");
        }
    }

    if (testCases && !Array.isArray(testCases)) {
        if (Array.isArray(testCases.testCases)) {
            testCases = testCases.testCases;
        } else if (Array.isArray(testCases.data)) {
            testCases = testCases.data;
        } else {
            testCases = [testCases];
        }
    }

    if (!Array.isArray(testCases) || testCases.length === 0) {
        throw new Error("No test cases were generated. Please try again.");
    }

    return testCases;
}


// ==================================================
// 7. DISPLAY HUMAN-READABLE TEST CASES
// ==================================================

function displayTestCases(testCases) {
    if (!result) return;

    result.innerHTML = `
        <div class="generated-test-cases">

            <div class="section-header">
                <h3>Generated Test Cases</h3>
                <span class="test-case-count">
                    Total: ${testCases.length}
                </span>
            </div>

            ${testCases.map((testCase, index) => {
                if (typeof testCase !== "object" || testCase === null) {
                    return `
                        <div class="test-case-card">
                            <h4>Test Case ${index + 1}</h4>
                            <p>${escapeHtml(testCase)}</p>
                        </div>
                    `;
                }

                const entries = Object.entries(testCase);

                const idEntry = entries.find(([key]) =>
                    /^(id|testcaseid|test_case_id)$/i.test(key)
                );

                const titleEntry = entries.find(([key]) =>
                    /^(title|name|scenario|testcasename|test_case_name)$/i.test(key)
                );

                const testCaseId = idEntry
                    ? formatFieldValue(idEntry[1])
                    : `TC${String(index + 1).padStart(3, "0")}`;

                const title = titleEntry
                    ? formatFieldValue(titleEntry[1])
                    : `Test Case ${index + 1}`;

                const remainingEntries = entries.filter(
                    ([key]) => key !== idEntry?.[0] &&
                               key !== titleEntry?.[0]
                );

                return `
                    <div class="test-case-card">

                        <div class="test-case-heading">
                            <span class="test-case-id">
                                ${escapeHtml(testCaseId)}
                            </span>

                            <h4>${escapeHtml(title)}</h4>
                        </div>

                        <div class="test-case-details">

                            ${remainingEntries.map(([key, value]) => {
                                const formattedName = formatFieldName(key);
                                const formattedValue = formatFieldValue(value);

                                if (Array.isArray(formattedValue)) {
                                    return `
                                        <div class="test-case-field">
                                            <strong>
                                                ${escapeHtml(formattedName)}
                                            </strong>

                                            <ol>
                                                ${formattedValue.map(item => `
                                                    <li>${escapeHtml(item)}</li>
                                                `).join("")}
                                            </ol>
                                        </div>
                                    `;
                                }

                                return `
                                    <div class="test-case-field">
                                        <strong>
                                            ${escapeHtml(formattedName)}
                                        </strong>

                                        <p>${escapeHtml(formattedValue)}</p>
                                    </div>
                                `;
                            }).join("")}

                        </div>

                    </div>
                `;
            }).join("")}

        </div>
    `;
}


// ==================================================
// 8. GENERATE TEST CASES
// ==================================================

generateBtn?.addEventListener("click", async () => {
    const requirement = requirementInput?.value.trim();

    if (!requirement) {
        alert("Please enter a requirement.");
        return;
    }

    try {
        generateBtn.disabled = true;
        generateBtn.textContent = "Generating...";

        if (result) {
            result.innerHTML = "<p>Generating test cases. Please wait...</p>";
        }

        if (exportActions) {
            exportActions.style.display = "none";
        }

        if (downloadExcelBtn) {
            downloadExcelBtn.style.display = "none";
        }

        window.generatedTestCases = [];

        const response = await fetch(`${API_BASE_URL}/api/generate`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                requirement
            })
        });

        const data = await readJsonResponse(response);

        const testCases = normalizeTestCases(data);

        window.generatedTestCases = testCases;

        displayTestCases(testCases);

        if (exportActions) {
            exportActions.style.display = "block";
        }

        if (downloadExcelBtn) {
            downloadExcelBtn.style.display = "inline-block";
        }

    } catch (error) {
        if (result) {
            result.innerHTML = `
                <p class="error-message">
                    ${escapeHtml(error.message)}
                </p>
            `;
        }

    } finally {
        generateBtn.disabled = false;
        generateBtn.textContent = "Generate Test Cases";
    }
});


// ==================================================
// 9. EXPORT ALL TEST CASES TO EXCEL
// ==================================================

downloadExcelBtn?.addEventListener("click", async () => {
    if (!window.generatedTestCases.length) {
        alert("Please generate test cases first.");
        return;
    }

    try {
        downloadExcelBtn.disabled = true;
        downloadExcelBtn.textContent = "Preparing Excel...";

        const response = await fetch(`${API_BASE_URL}/api/export-excel`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                testCases: window.generatedTestCases
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));

            throw new Error(
                errorData.message || "Excel download failed."
            );
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = "All-Test-Cases.xlsx";

        document.body.appendChild(link);
        link.click();
        link.remove();

        window.URL.revokeObjectURL(url);

    } catch (error) {
        alert(error.message);

    } finally {
        downloadExcelBtn.disabled = false;
        downloadExcelBtn.textContent = "Export All Test Cases to Excel";
    }
});


// ==================================================
// 10. SELECT EVIDENCE FILES
// ==================================================

evidenceFileInput?.addEventListener("change", () => {
    const files = Array.from(evidenceFileInput.files || []);

    if (files.length > MAX_EVIDENCE_FILES) {
        alert(`You can upload a maximum of ${MAX_EVIDENCE_FILES} files at a time.`);

        evidenceFileInput.value = "";
        selectedFiles = [];

        if (selectedFilesDisplay) {
            selectedFilesDisplay.innerHTML = "";
        }

        return;
    }

    selectedFiles = files;

    displaySelectedFiles();
});


// ==================================================
// 11. DISPLAY FILES AND INDIVIDUAL DESCRIPTIONS
// ==================================================

function displaySelectedFiles() {
    if (!selectedFilesDisplay) return;

    if (selectedFiles.length === 0) {
        selectedFilesDisplay.innerHTML = "";
        return;
    }

    selectedFilesDisplay.innerHTML = `
        <div class="selected-evidence-container">

            <h3>Selected Evidence Files (${selectedFiles.length}/10)</h3>

            ${selectedFiles.map((file, index) => `
                <div class="selected-file-card">

                    <div class="selected-file-heading">
                        <strong>
                            Screenshot / File ${index + 1}
                        </strong>

                        <span>${escapeHtml(file.name)}</span>
                    </div>

                    <div class="form-group">

                        <label for="fileDescription${index}">
                            Description for ${escapeHtml(file.name)}
                        </label>

                        <textarea
                            id="fileDescription${index}"
                            class="file-description-input"
                            data-file-index="${index}"
                            rows="3"
                            placeholder="Describe what this screenshot or file shows..."></textarea>

                    </div>

                </div>
            `).join("")}

        </div>
    `;
}


// ==================================================
// 12. GET INDIVIDUAL FILE DESCRIPTIONS
// ==================================================

function getFileDescriptions() {
    return selectedFiles.map((_file, index) => {
        const descriptionInput = document.getElementById(
            `fileDescription${index}`
        );

        return descriptionInput?.value.trim() || "";
    });
}


// ==================================================
// 13. UPLOAD EVIDENCE
// ==================================================

uploadEvidenceBtn?.addEventListener("click", async () => {
    const evidenceTitle = evidenceTitleInput?.value.trim();
    const testCaseId = testCaseIdInput?.value.trim();
    const evidenceDescription = evidenceDescriptionInput?.value.trim();

    if (!evidenceTitle || !testCaseId) {
        alert("Please enter Evidence Title and Test Case ID.");
        return;
    }

    if (selectedFiles.length === 0) {
        alert("Please select at least one file.");
        return;
    }

    if (selectedFiles.length > MAX_EVIDENCE_FILES) {
        alert("Maximum 10 files are allowed.");
        return;
    }

    const fileDescriptions = getFileDescriptions();

    if (fileDescriptions.some(description => !description)) {
        alert("Please enter a description for every selected file.");
        return;
    }

    const formData = new FormData();

    formData.append("evidenceTitle", evidenceTitle);
    formData.append("testCaseId", testCaseId);
    formData.append("evidenceDescription", evidenceDescription);

    // Send individual descriptions as an ordered JSON array.
    formData.append(
        "fileDescriptions",
        JSON.stringify(fileDescriptions)
    );

    selectedFiles.forEach(file => {
        formData.append("evidenceFiles", file);
    });

    try {
        uploadEvidenceBtn.disabled = true;
        uploadEvidenceBtn.textContent = "Uploading...";

        const response = await fetch(
            `${API_BASE_URL}/api/evidence/upload`,
            {
                method: "POST",
                body: formData
            }
        );

        const data = await readJsonResponse(response);

        if (evidenceResult) {
            evidenceResult.textContent =
                data.message || "Evidence uploaded successfully.";
        }

        evidenceTitleInput.value = "";
        testCaseIdInput.value = "";
        evidenceDescriptionInput.value = "";
        evidenceFileInput.value = "";

        selectedFiles = [];

        if (selectedFilesDisplay) {
            selectedFilesDisplay.innerHTML = "";
        }

        await loadEvidence();

    } catch (error) {
        if (evidenceResult) {
            evidenceResult.textContent = error.message;
        }

    } finally {
        uploadEvidenceBtn.disabled = false;
        uploadEvidenceBtn.textContent = "Upload Evidence";
    }
});


// ==================================================
// 14. EVIDENCE FILE ACTIONS
// ==================================================

function createEvidenceFileActions(evidence, file) {
    const evidenceId = encodeURIComponent(evidence.evidenceId);
    const storedName = encodeURIComponent(file.storedName);

    const viewUrl =
        `${API_BASE_URL}/api/evidence/${evidenceId}/files/${storedName}/view`;

    const downloadUrl =
        `${API_BASE_URL}/api/evidence/${evidenceId}/files/${storedName}/download`;

    return `
        <div class="evidence-file-actions">

            <a
                class="evidence-view-btn"
                href="${viewUrl}"
                target="_blank"
                rel="noopener noreferrer">
                View
            </a>

            <a
                class="evidence-download-btn"
                href="${downloadUrl}">
                Download
            </a>

            <button
                type="button"
                class="evidence-delete-btn"
                data-action="delete"
                data-evidence-id="${escapeHtml(evidence.evidenceId)}"
                data-stored-name="${escapeHtml(file.storedName)}">
                Delete
            </button>

        </div>
    `;
}


// ==================================================
// 15. DISPLAY EVIDENCE LIST
// ==================================================

function displayEvidenceList(records) {
    if (!evidenceList) return;

    if (!records || records.length === 0) {
        evidenceList.innerHTML = "<p>No evidence uploaded yet.</p>";
        return;
    }

    evidenceList.innerHTML = records.map(evidence => {
        const files = Array.isArray(evidence.files)
            ? evidence.files
            : [];

        return `
            <div class="evidence-item">

                <h3>${escapeHtml(evidence.evidenceTitle)}</h3>

                <p>
                    <strong>Test Case ID:</strong>
                    ${escapeHtml(evidence.testCaseId)}
                </p>

                <p>
                    <strong>Overall Description:</strong>
                    ${escapeHtml(evidence.evidenceDescription || "-")}
                </p>

                <div class="evidence-files">

                    ${files.map(file => {
                        const originalName =
                            file.originalName ||
                            file.filename ||
                            file.storedName ||
                            "Unknown file";

                        return `
                            <div class="evidence-file-item">

                                <div class="evidence-file-info">

                                    <span class="evidence-file-name">
                                        ${escapeHtml(originalName)}
                                    </span>

                                    <p class="evidence-file-description">
                                        ${escapeHtml(file.description || "No individual description available")}
                                    </p>

                                </div>

                                ${file.storedName
                                    ? createEvidenceFileActions(evidence, file)
                                    : "<span>File reference unavailable</span>"
                                }

                            </div>
                        `;
                    }).join("")}

                </div>

                <div class="evidence-record-actions">

                    <button
                        type="button"
                        class="evidence-word-btn"
                        data-action="word"
                        data-evidence-id="${escapeHtml(evidence.evidenceId)}">
                        Download Word Document
                    </button>

                </div>

            </div>
        `;
    }).join("");
}


// ==================================================
// 16. DELETE INDIVIDUAL EVIDENCE FILE
// ==================================================

async function deleteEvidenceFile(evidenceId, storedName, button) {
    const confirmed = window.confirm(
        "Are you sure you want to delete this evidence file?"
    );

    if (!confirmed) return;

    try {
        button.disabled = true;
        button.textContent = "Deleting...";

        const response = await fetch(
            `${API_BASE_URL}/api/evidence/${encodeURIComponent(evidenceId)}/files/${encodeURIComponent(storedName)}`,
            {
                method: "DELETE"
            }
        );

        const data = await readJsonResponse(response);

        if (evidenceResult) {
            evidenceResult.textContent =
                data.message || "Evidence file deleted successfully.";
        }

        await loadEvidence();

    } catch (error) {
        alert(error.message);

        button.disabled = false;
        button.textContent = "Delete";
    }
}


// ==================================================
// 17. DOWNLOAD WORD DOCUMENT
// ==================================================

async function downloadEvidenceWord(evidenceId, button) {
    try {
        button.disabled = true;
        button.textContent = "Preparing Word Document...";

        const response = await fetch(
            `${API_BASE_URL}/api/evidence/${encodeURIComponent(evidenceId)}/word`
        );

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));

            throw new Error(
                errorData.message || "Word document download failed."
            );
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = `Evidence-${evidenceId}.docx`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        window.URL.revokeObjectURL(url);

    } catch (error) {
        alert(error.message);

    } finally {
        button.disabled = false;
        button.textContent = "Download Word Document";
    }
}


// ==================================================
// 18. HANDLE EVIDENCE BUTTON CLICKS
// ==================================================

evidenceList?.addEventListener("click", async event => {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const button = target.closest("button[data-action]");

    if (!button) return;

    const action = button.dataset.action;
    const evidenceId = button.dataset.evidenceId;

    if (!evidenceId) return;

    if (action === "delete") {
        const storedName = button.dataset.storedName;

        if (!storedName) {
            alert("Evidence file reference is missing.");
            return;
        }

        await deleteEvidenceFile(evidenceId, storedName, button);
    }

    if (action === "word") {
        await downloadEvidenceWord(evidenceId, button);
    }
});


// ==================================================
// 19. LOAD EVIDENCE
// ==================================================

async function loadEvidence() {
    if (!evidenceList) return;

    try {
        evidenceList.innerHTML = "<p>Loading evidence...</p>";

        const response = await fetch(
            `${API_BASE_URL}/api/evidence`
        );

        const data = await readJsonResponse(response);

        displayEvidenceList(data.evidence || []);

    } catch (error) {
        evidenceList.innerHTML = `
            <p>Unable to load evidence: ${escapeHtml(error.message)}</p>
        `;
    }
}


// ==================================================
// 20. REFRESH EVIDENCE
// ==================================================

refreshEvidenceBtn?.addEventListener("click", () => {
    loadEvidence();
});


// ==================================================
// 21. INITIAL LOAD
// ==================================================

loadEvidence();
// ==================================================
// 22. LOGOUT FUNCTIONALITY
// ==================================================

const logoutBtn = document.getElementById("logoutBtn");

logoutBtn?.addEventListener("click", async () => {

    const confirmed = confirm("Are you sure you want to log out?");

    if (!confirmed) return;

    try {
        logoutBtn.disabled = true;
        logoutBtn.textContent = "Logging out...";

        const response = await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "same-origin"
        });

        const data = await response.json();

        if (response.ok && data.success) {
            window.location.replace("/login.html");
        } else {
            throw new Error(data.message || "Logout failed.");
        }

    } catch (error) {
        alert(error.message);

        logoutBtn.disabled = false;
        logoutBtn.textContent = "Logout";
    }

});

