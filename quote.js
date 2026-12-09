const quoteForm = document.querySelector("#quote-request-form");
const quoteStatus = document.querySelector("#quote-status");

quoteForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const formData = new FormData(quoteForm);
    const subject = `Tour quote request from ${formData.get("name")}`;
    const message = [
        `Name: ${formData.get("name")}`,
        `Email: ${formData.get("email")}`,
        `Phone: ${formData.get("phone") || "Not provided"}`,
        `Tour: ${formData.get("tour") || "Not specified"}`,
        "",
        "Message:",
        formData.get("message")
    ].join("\n");

    quoteStatus.textContent = "Opening your email app with the quote request…";
    window.location.href = `mailto:askmotleystoursandtravels@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
});
