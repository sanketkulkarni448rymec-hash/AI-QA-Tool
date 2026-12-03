
// ==========================================
// AI CO-PILOT - APPLICATION INTEGRATION
// Separate integration file
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    const aiNavBtn = document.getElementById("aiAssistantNavBtn");
    const aiSection = document.getElementById("aiAssistantSection");
    const aiContainer = document.getElementById("aiAssistantContainer");

    const generatorSection = document.getElementById("generatorSection");
    const evidenceSection = document.getElementById("evidenceSection");

    const generatorNavBtn = document.getElementById("generatorNavBtn");
    const evidenceNavBtn = document.getElementById("evidenceNavBtn");

    if (!aiNavBtn || !aiSection || !aiContainer) {
        console.error("AI Co-Pilot integration: Required HTML elements not found.");
        return;
    }

    // Load the separate AI Assistant page
    if (!aiContainer.querySelector("iframe")) {

        const iframe = document.createElement("iframe");

        iframe.src = "ai-assistant.html";
        iframe.title = "AI Co-Pilot";
        iframe.style.width = "100%";
        iframe.style.height = "calc(100vh - 40px)";
        iframe.style.border = "none";
        iframe.style.display = "block";

        aiContainer.appendChild(iframe);
    }

    function showAICopilot() {

        if (generatorSection) {
            generatorSection.style.display = "none";
        }

        if (evidenceSection) {
            evidenceSection.style.display = "none";
        }

        aiSection.style.display = "block";

        aiNavBtn.classList.add("active");

        generatorNavBtn?.classList.remove("active");
        evidenceNavBtn?.classList.remove("active");
    }

    aiNavBtn.addEventListener("click", showAICopilot);
    // Hide AI Co-Pilot when opening Test Case Generator
generatorNavBtn?.addEventListener("click", () => {
    aiSection.style.display = "none";
    aiNavBtn.classList.remove("active");
});

// Hide AI Co-Pilot when opening Evidence Management
evidenceNavBtn?.addEventListener("click", () => {
    aiSection.style.display = "none";
    aiNavBtn.classList.remove("active");
});

});
