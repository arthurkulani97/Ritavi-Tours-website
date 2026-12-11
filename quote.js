const quoteForm = document.querySelector("#quote-request-form");
const quoteStatus = document.querySelector("#quote-status");
const quoteSubmit = quoteForm.querySelector('button[type="submit"]');

quoteForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = new FormData(quoteForm);
    const request = Object.fromEntries(formData.entries());

    quoteSubmit.disabled = true;
    quoteForm.setAttribute("aria-busy", "true");
    quoteStatus.textContent = "Sending your quote request...";

    try {
        const response = await fetch("/api/quote", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(request)
        });
        let result;
        try {
            result = await response.json();
        } catch {
            throw new Error("The server returned an invalid response.");
        }

        if (!response.ok) {
            throw new Error(result.error || "We couldn't send your request.");
        }

        quoteStatus.textContent = "Your quote request has been sent.";
        quoteForm.reset();
    } catch (error) {
        console.error("Quote request could not be delivered:", error);
        quoteStatus.textContent = `${error.message} Please email ritavitours@outlook.com directly.`;
    } finally {
        quoteSubmit.disabled = false;
        quoteForm.removeAttribute("aria-busy");
    }
});
