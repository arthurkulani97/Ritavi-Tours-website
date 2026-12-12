const EMAILJS_SERVICE_ID = "YOUR_EMAILJS_SERVICE_ID";
const EMAILJS_TEMPLATE_ID = "YOUR_EMAILJS_TEMPLATE_ID";
const EMAILJS_CONFIRMATION_TEMPLATE_ID = "";
const EMAILJS_PUBLIC_KEY = "YOUR_EMAILJS_PUBLIC_KEY";

const quoteForm = document.querySelector("#quote-request-form");
const quoteStatus = document.querySelector("#quote-status");
if (!quoteForm || !quoteStatus) throw new Error("Quote form markup could not be found.");
const quoteSubmit = quoteForm.querySelector('button[type="submit"]');
const travelDateInput = quoteForm.elements.travelDate;
if (!quoteSubmit || !travelDateInput) throw new Error("Quote form controls could not be found.");
const successMessage = "Thank you for choosing Ritavi Tours and Travel! Your quotation request has been submitted successfully. Our team will contact you shortly.";
const fallbackEmail = "ritavitours@outlook.com";
const allowedDestinations = new Set([
    "Johannesburg & Soweto",
    "Pilanesberg",
    "Private Tour",
    "Other"
]);
const allowedTourPackages = new Set([
    "Full Day Soweto Apartheid Museum And Lunch",
    "Soweto Half Day Tour",
    "Ultimate Johannesburg Tour",
    "Lion Park Half Day Tour",
    "Lesedi Cultural Village Tour",
    "Cradle Of Humankind And Sterkfontein Caves Tour",
    "Pretoria Half Day Tour",
    "Pretoria And Lion Park Tour",
    "Elephant And Monkey Sanctuaries Half Day Tour",
    "Pretoria Diamond Mine Tour",
    "Johannesburg City Tour",
    "Apartheid Museum Tour",
    "Soweto And Lunch Tour",
    "Ann Van Dyk Cheetah Centre Tour",
    "Ultimate Pilanesburg Day Tour",
    "2 Day 4-Star Pilanesburg Safari Tour",
    "3 Day 4-Star Pilanesburg Safari Tour",
    "1-3 pax (Excludes Entrance Fees)",
    "1-12 pax (Excludes Entrance Fees)",
    "Other / Custom Package"
]);

function setStatus(message, state) {
    quoteStatus.textContent = message;
    quoteStatus.className = `quote-status is-${state}`;
}

function isEmailjsConfigured() {
    return [EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY]
        .every((value) => value && !value.startsWith("YOUR_"));
}

function isValidQuoteRequest(request) {
    const phoneDigits = request.phone.match(/\d/g) || [];
    const requestedDate = /^\d{4}-\d{2}-\d{2}$/.test(request.travelDate)
        ? new Date(`${request.travelDate}T00:00:00.000Z`)
        : null;

    return (
        request.name.length >= 2 &&
        request.name.length <= 100 &&
        request.email.length <= 254 &&
        !/[\r\n]/.test(request.email) &&
        /^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(request.email) &&
        request.phone.length <= 30 &&
        /^\+?[0-9().\-\s]+$/.test(request.phone) &&
        phoneDigits.length >= 7 &&
        phoneDigits.length <= 15 &&
        allowedDestinations.has(request.destination) &&
        allowedTourPackages.has(request.tourPackage) &&
        requestedDate &&
        !Number.isNaN(requestedDate.getTime()) &&
        requestedDate.toISOString().slice(0, 10) === request.travelDate &&
        request.travelDate >= travelDateInput.min &&
        /^[1-9]\d{0,2}$/.test(request.travellers) &&
        Number(request.travellers) <= 100 &&
        request.requirements.length <= 3000
    );
}

function buildTemplateParams(request, recipientEmail) {
    const requirements = request.requirements || "None provided";
    return {
        from_name: request.name,
        customer_name: request.name,
        name: request.name,
        full_name: request.name,
        from_email: request.email,
        customer_email: request.email,
        reply_to: request.email,
        email: request.email,
        phone: request.phone,
        contact_number: request.phone,
        destination: request.destination,
        tour_package: request.tourPackage,
        tourPackage: request.tourPackage,
        travel_date: request.travelDate,
        preferred_travel_date: request.travelDate,
        travelDate: request.travelDate,
        travellers: request.travellers,
        number_of_travellers: request.travellers,
        requirements,
        additional_requirements: requirements,
        message: requirements,
        to_email: recipientEmail,
        to_name: "Ritavi Tours and Travel",
        subject: "New Request a Quote – Ritavi Tours and Travel"
    };
}

const localToday = new Date();
localToday.setMinutes(localToday.getMinutes() - localToday.getTimezoneOffset());
travelDateInput.min = localToday.toISOString().slice(0, 10);

quoteForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = new FormData(quoteForm);
    const values = Object.fromEntries(formData.entries());
    const request = {
        name: String(values.name || "").trim(),
        email: String(values.email || "").trim(),
        phone: String(values.phone || "").trim(),
        destination: String(values.destination || "").trim(),
        tourPackage: String(values.tourPackage || "").trim(),
        travelDate: String(values.travelDate || "").trim(),
        travellers: String(values.travellers || "").trim(),
        requirements: String(values.requirements || "")
            .trim()
            .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ""),
        website: String(values.website || "").trim()
    };

    if (request.website) {
        quoteForm.reset();
        setStatus(successMessage, "success");
        window.alert(successMessage);
        return;
    }

    if (!isValidQuoteRequest(request)) {
        setStatus("Please check all required quote details and try again.", "error");
        return;
    }

    if (!isEmailjsConfigured()) {
        console.error("EmailJS is not configured. Set EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID and EMAILJS_PUBLIC_KEY at the top of quote.js.");
        setStatus(`Quote requests are temporarily unavailable. Please contact us at ${fallbackEmail}.`, "error");
        return;
    }

    if (!window.emailjs || typeof window.emailjs.send !== "function") {
        console.error("EmailJS SDK failed to load.");
        setStatus(`We couldn't send your request. Please contact us at ${fallbackEmail}.`, "error");
        return;
    }

    quoteSubmit.disabled = true;
    quoteForm.setAttribute("aria-busy", "true");
    setStatus("Submitting your quotation request...", "pending");

    try {
        await window.emailjs.send(
            EMAILJS_SERVICE_ID,
            EMAILJS_TEMPLATE_ID,
            buildTemplateParams(request, fallbackEmail),
            { publicKey: EMAILJS_PUBLIC_KEY }
        );

        if (EMAILJS_CONFIRMATION_TEMPLATE_ID && !EMAILJS_CONFIRMATION_TEMPLATE_ID.startsWith("YOUR_")) {
            try {
                await window.emailjs.send(
                    EMAILJS_SERVICE_ID,
                    EMAILJS_CONFIRMATION_TEMPLATE_ID,
                    buildTemplateParams(request, request.email),
                    { publicKey: EMAILJS_PUBLIC_KEY }
                );
            } catch (confirmationError) {
                console.warn("Quote request sent, but the confirmation email could not be delivered:", confirmationError);
            }
        }

        quoteForm.reset();
        setStatus(successMessage, "success");
        window.alert(successMessage);
    } catch (error) {
        console.error("Quote request could not be delivered:", error);
        setStatus(`We couldn't send your request. Please contact us at ${fallbackEmail}.`, "error");
    } finally {
        quoteSubmit.disabled = false;
        quoteForm.removeAttribute("aria-busy");
    }
});
