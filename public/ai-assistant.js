
document.addEventListener("DOMContentLoaded", () => {

    const chatMessages = document.getElementById("chatMessages");
    const chatInput = document.getElementById("chatInput");
    const sendChatBtn = document.getElementById("sendChatBtn");
    const newChatBtn = document.getElementById("newChatBtn");
    const welcomeScreen = document.getElementById("welcomeScreen");
    const suggestionButtons = document.querySelectorAll(".suggestion-btn");

    let conversation = [];
    let isLoading = false;

    // ==========================================
    // DISPLAY MESSAGE
    // ==========================================

    function displayMessage(role, text) {

        const messageDiv = document.createElement("div");

        messageDiv.className =
            role === "user" ? "user-message" : "assistant-message";

        const content = document.createElement("div");
        content.className = "message-content";

        // Format Gemini response without changing user messages
        if (role === "assistant") {
            content.innerHTML = formatAIResponse(text);
        } else {
            content.textContent = text;
        }

        messageDiv.appendChild(content);
        chatMessages.appendChild(messageDiv);

        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    // ==========================================
    // LOADING INDICATOR
    // ==========================================

    function showLoading() {

        const loadingDiv = document.createElement("div");

        loadingDiv.id = "aiLoading";
        loadingDiv.className = "assistant-message";

        const content = document.createElement("div");
        content.className = "message-content";
        content.textContent = "QualiAI is thinking...";

        loadingDiv.appendChild(content);
        chatMessages.appendChild(loadingDiv);

        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function removeLoading() {
        document.getElementById("aiLoading")?.remove();
    }

    // ==========================================
    // SEND MESSAGE TO GEMINI
    // ==========================================

    async function sendMessage(message) {

        const userMessage = message.trim();

        if (!userMessage || isLoading) return;

        if (welcomeScreen) {
            welcomeScreen.remove();
        }

        conversation.push({
            role: "user",
            text: userMessage
        });

        displayMessage("user", userMessage);

        chatInput.value = "";

        isLoading = true;
        sendChatBtn.disabled = true;

        showLoading();

        try {

            const response = await fetch("/api/chat", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    messages: conversation
                })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Unable to get AI response."
                );
            }

            const aiReply = data.reply;

            conversation.push({
                role: "model",
                text: aiReply
            });

            removeLoading();
            displayMessage("assistant", aiReply);

        } catch (error) {

            removeLoading();

            console.error("AI Co-Pilot error:", error);

            // Remove the unanswered user message from history
            conversation.pop();

            displayMessage(
                "assistant",
                error.message || "Something went wrong. Please try again."
            );

        } finally {

            isLoading = false;
            sendChatBtn.disabled = false;
            chatInput.focus();

        }
    }

    // ==========================================
    // SEND BUTTON
    // ==========================================

    sendChatBtn.addEventListener("click", () => {
        sendMessage(chatInput.value);
    });

    // ==========================================
    // ENTER TO SEND
    // SHIFT + ENTER FOR NEW LINE
    // ==========================================

    chatInput.addEventListener("keydown", (event) => {

        if (event.key === "Enter" && !event.shiftKey) {

            event.preventDefault();
            sendMessage(chatInput.value);

        }
    });

    // ==========================================
    // SUGGESTED PROMPTS
    // ==========================================

    suggestionButtons.forEach((button) => {

        button.addEventListener("click", () => {

            const prompt = button.dataset.prompt;

            if (prompt) {
                sendMessage(prompt);
            }

        });

    });

    // ==========================================
    // NEW CHAT
    // ==========================================

    newChatBtn.addEventListener("click", () => {

        conversation = [];
        chatMessages.innerHTML = "";

        if (welcomeScreen) {
            chatMessages.appendChild(welcomeScreen);
        } else {
            const welcome = document.createElement("div");
            welcome.className = "welcome-screen";
            welcome.id = "welcomeScreen";

            const heading = document.createElement("h2");
            heading.textContent = "How can I help you today?";

            welcome.appendChild(heading);
            chatMessages.appendChild(welcome);
        }

        chatInput.value = "";
        chatInput.focus();

    });

});
