const quoteForm = document.querySelector("#quote-request-form");
const quoteStatus = document.querySelector("#quote-status");
const quoteSubmit = quoteForm.querySelector('button[type="submit"]');
const travelDateInput = quoteForm.elements.travelDate;
const successMessage = "Thank you for choosing Ritavi Tours and Travel! Your quotation request has been submitted successfully. Our team will contact you shortly.";
const fallbackEmail = "ritavitours@outlook.com";

function createRequestId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }

    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function setStatus(message, state) {
    quoteStatus.textContent = message;
    quoteStatus.className = `quote-status is-${state}`;
}

function getErrorMessage(error) {
    const message = (error instanceof Error ? error.message : "We couldn't send your request.")
        .replace(/Please email us directly\.?/gi, "")
        .trim();

    if (message.toLowerCase().includes(fallbackEmail)) return message;
    return `${message} Please contact us at ${fallbackEmail}.`;
}

let requestId = createRequestId();
const localToday = new Date();
localToday.setMinutes(localToday.getMinutes() - localToday.getTimezoneOffset());
travelDateInput.min = localToday.toISOString().slice(0, 10);

quoteForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = new FormData(quoteForm);
    const request = Object.fromEntries(formData.entries());

    quoteSubmit.disabled = true;
    quoteForm.setAttribute("aria-busy", "true");
    setStatus("Submitting your quotation request...", "pending");

    try {
        const response = await fetch("/api/quote", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Idempotency-Key": requestId
            },
            body: JSON.stringify(request)
        });
        let result;
        try {
            result = await response.json();
        } catch {
            throw new Error("The server returned an invalid response.");
        }

        if (!response.ok) {
            const message = result.error || "We couldn't send your request.";
            if (response.status < 500) {
                setStatus(message, "error");
                return;
            }
            throw new Error(message);
        }

        quoteForm.reset();
        requestId = createRequestId();
        setStatus(successMessage, "success");
        window.alert(successMessage);
    } catch (error) {
        console.error("Quote request could not be delivered:", error);
        setStatus(getErrorMessage(error), "error");
    } finally {
        quoteSubmit.disabled = false;
        quoteForm.removeAttribute("aria-busy");
    }
});
