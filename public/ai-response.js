
/* ==========================================
   QUALIAI - GEMINI RESPONSE FORMATTER
========================================== */

function formatAIResponse(text) {

    if (!text) return "";

    const html = marked.parse(text, {
        gfm: true,
        breaks: true
    });

    return DOMPurify.sanitize(html, {
        USE_PROFILES: { html: true }
    });
}
