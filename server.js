const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const nodemailer = require("nodemailer");

const root = path.resolve(__dirname);
const firstPort = Number(process.env.PORT) || 5173;
const quoteRecipient = "ritavitours@outlook.com";
const quoteSuccessMessage = "Thank you for choosing Ritavi Tours and Travel! Your quotation request has been submitted successfully. Our team will contact you shortly.";
const maxQuoteBodyBytes = 16 * 1024;
const quoteRateWindowMs = 15 * 60 * 1000;
const maxQuoteRequestsPerWindow = 5;
const quoteRequestTtlMs = 30 * 60 * 1000;
const maxCachedQuoteRequests = 2000;
const maxRateLimitAddresses = 10000;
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
const quoteRequests = new Map();
const quoteRequestTimestamps = new Map();
const contentTypes = {
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".js": "text/javascript; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".webp": "image/webp"
};

function sendJson(response, statusCode, data) {
    response.writeHead(statusCode, {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8"
    });
    response.end(JSON.stringify(data));
}

function cleanupQuoteRequests(now) {
    for (const [key, requestState] of quoteRequests) {
        if (requestState.expiresAt <= now) quoteRequests.delete(key);
    }

    for (const [address, timestamps] of quoteRequestTimestamps) {
        const recentTimestamps = timestamps.filter((timestamp) => now - timestamp < quoteRateWindowMs);
        if (recentTimestamps.length) {
            quoteRequestTimestamps.set(address, recentTimestamps);
        } else {
            quoteRequestTimestamps.delete(address);
        }
    }

    while (quoteRequestTimestamps.size >= maxRateLimitAddresses) {
        const oldestAddress = quoteRequestTimestamps.keys().next().value;
        if (!oldestAddress) break;
        quoteRequestTimestamps.delete(oldestAddress);
    }
}

function isQuoteRateLimited(address, now) {
    const timestamps = quoteRequestTimestamps.get(address) || [];
    if (timestamps.length >= maxQuoteRequestsPerWindow) return true;
    timestamps.push(now);
    quoteRequestTimestamps.set(address, timestamps);
    return false;
}

async function handleQuoteRequest(request, response) {
    if (request.method !== "POST") {
        response.setHeader("Allow", "POST");
        sendJson(response, 405, { error: "Use POST to send a quote request." });
        return;
    }

    const contentType = request.headers["content-type"] || "";
    if (!contentType.toLowerCase().startsWith("application/json")) {
        sendJson(response, 415, { error: "The quote request must be sent as JSON." });
        return;
    }

    const idempotencyKey = request.headers["idempotency-key"];
    if (typeof idempotencyKey !== "string" || !/^[a-zA-Z0-9-]{16,100}$/.test(idempotencyKey)) {
        sendJson(response, 400, { error: "Please submit the request again." });
        return;
    }

    let body;
    try {
        body = await new Promise((resolve, reject) => {
            let requestBody = "";
            let tooLarge = false;
            request.setEncoding("utf8");
            request.on("data", (chunk) => {
                if (tooLarge) return;
                requestBody += chunk;
                if (Buffer.byteLength(requestBody, "utf8") > maxQuoteBodyBytes) {
                    tooLarge = true;
                    requestBody = "";
                }
            });
            request.once("end", () => resolve(tooLarge ? null : requestBody));
            request.once("error", reject);
        });
    } catch (error) {
        console.error("Could not read quote request:", error);
        if (!response.headersSent) sendJson(response, 400, { error: "Could not read the quote request." });
        return;
    }

    if (body === null) {
        sendJson(response, 413, { error: "The quote request is too large." });
        return;
    }

    let payload;
    try {
        payload = JSON.parse(body);
    } catch {
        sendJson(response, 400, { error: "The quote request contains invalid JSON." });
        return;
    }

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        sendJson(response, 400, { error: "Please provide valid quote request details." });
        return;
    }

    const name = typeof payload.name === "string" ? payload.name.trim() : "";
    const email = typeof payload.email === "string" ? payload.email.trim() : "";
    const phone = typeof payload.phone === "string" ? payload.phone.trim() : "";
    const destination = typeof payload.destination === "string" ? payload.destination.trim() : "";
    const tourPackage = typeof payload.tourPackage === "string" ? payload.tourPackage.trim() : "";
    const travelDate = typeof payload.travelDate === "string" ? payload.travelDate.trim() : "";
    const travellers = typeof payload.travellers === "string" ? payload.travellers.trim() : "";
    const requirements = typeof payload.requirements === "string"
        ? payload.requirements.trim().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
        : "";
    const honeypot = typeof payload.website === "string" ? payload.website.trim() : "";
    const phoneDigits = phone.match(/\d/g) || [];
    const requestedDate = /^\d{4}-\d{2}-\d{2}$/.test(travelDate)
        ? new Date(`${travelDate}T00:00:00.000Z`)
        : null;

    if (
        honeypot ||
        !name ||
        name.length < 2 ||
        name.length > 100 ||
        !email ||
        email.length > 254 ||
        /[\r\n]/.test(email) ||
        !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(email) ||
        phone.length > 30 ||
        !/^\+?[0-9().\-\s]+$/.test(phone) ||
        phoneDigits.length < 7 ||
        phoneDigits.length > 15 ||
        !allowedDestinations.has(destination) ||
        !allowedTourPackages.has(tourPackage) ||
        !requestedDate ||
        Number.isNaN(requestedDate.getTime()) ||
        requestedDate.toISOString().slice(0, 10) !== travelDate ||
        !/^[1-9]\d{0,2}$/.test(travellers) ||
        Number(travellers) > 100 ||
        requirements.length > 3000
    ) {
        sendJson(response, 400, { error: "Please check all required quote details and try again." });
        return;
    }

    const now = Date.now();
    cleanupQuoteRequests(now);
    const existingRequest = quoteRequests.get(idempotencyKey);
    const fingerprint = createHash("sha256").update(JSON.stringify({
        name,
        email,
        phone,
        destination,
        tourPackage,
        travelDate,
        travellers,
        requirements
    })).digest("hex");

    if (existingRequest) {
        if (existingRequest.fingerprint !== fingerprint) {
            sendJson(response, 409, { error: "This request key has already been used for different quote details." });
            return;
        }
        existingRequest.expiresAt = now + quoteRequestTtlMs;
        if (existingRequest.status === "sent") {
            sendJson(response, 200, { message: quoteSuccessMessage });
            return;
        }
        if (existingRequest.status === "pending") {
            sendJson(response, 409, { error: "This quote request is already being processed." });
            return;
        }
    }

    const smtpHost = (process.env.SMTP_HOST || "smtp-mail.outlook.com").trim();
    const smtpUser = (process.env.SMTP_USER || quoteRecipient).trim();
    const smtpPass = process.env.SMTP_PASS;
    const smtpPort = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;
    const secureSetting = process.env.SMTP_SECURE && process.env.SMTP_SECURE.toLowerCase();
    const secure = secureSetting ? secureSetting === "true" : smtpPort === 465;

    if (
        !smtpHost ||
        !smtpUser ||
        !smtpPass ||
        !Number.isInteger(smtpPort) ||
        smtpPort < 1 ||
        smtpPort > 65535 ||
        (secureSetting && secureSetting !== "true" && secureSetting !== "false")
    ) {
        console.error("Quote email delivery is not configured. Set valid SMTP settings in the server environment.");
        sendJson(response, 503, { error: "Quote requests are temporarily unavailable. Please try again later." });
        return;
    }

    if (!existingRequest && quoteRequests.size >= maxCachedQuoteRequests) {
        sendJson(response, 503, { error: "Quote requests are temporarily unavailable. Please try again later." });
        return;
    }

    const clientAddress = request.socket.remoteAddress || "unknown";
    if (isQuoteRateLimited(clientAddress, now)) {
        sendJson(response, 429, { error: "Too many quote requests. Please try again later." });
        return;
    }

    if (existingRequest) {
        existingRequest.status = "pending";
    } else {
        quoteRequests.set(idempotencyKey, {
            status: "pending",
            expiresAt: now + quoteRequestTtlMs,
            adminEmailSent: false,
            fingerprint
        });
    }

    const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure,
        requireTLS: smtpPort === 587 && !secure,
        auth: { user: smtpUser, pass: smtpPass },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000
    });

    const requestState = quoteRequests.get(idempotencyKey);
    try {
        if (!requestState.adminEmailSent) {
            await transporter.sendMail({
                from: process.env.SMTP_FROM || smtpUser,
                to: quoteRecipient,
                replyTo: email,
                subject: "New Request a Quote – Ritavi Tours and Travel",
                text: [
                    "New quotation request",
                    "",
                    `Full name: ${name}`,
                    `Customer email: ${email}`,
                    `Contact number: ${phone}`,
                    `Destination: ${destination}`,
                    `Tour package: ${tourPackage}`,
                    `Preferred travel date: ${travelDate}`,
                    `Number of travellers: ${travellers}`,
                    "",
                    "Additional requirements:",
                    requirements || "None provided"
                ].join("\n")
            });
            requestState.adminEmailSent = true;
        }

        await transporter.sendMail({
            from: process.env.SMTP_FROM || smtpUser,
            to: email,
            replyTo: quoteRecipient,
            subject: "We received your quotation request – Ritavi Tours and Travel",
            text: [
                `Dear ${name},`,
                "",
                "Thank you for choosing Ritavi Tours and Travel! We have received your quotation request.",
                "Our team will review your details and contact you shortly.",
                "",
                `Destination: ${destination}`,
                `Tour package: ${tourPackage}`,
                `Preferred travel date: ${travelDate}`,
                `Number of travellers: ${travellers}`,
                "",
                "Kind regards,",
                "Ritavi Tours and Travel"
            ].join("\n")
        });
        requestState.status = "sent";
        requestState.expiresAt = Date.now() + quoteRequestTtlMs;
        sendJson(response, 200, { message: quoteSuccessMessage });
    } catch (error) {
        console.error("Quote request email delivery failed:", error);
        requestState.status = "retryable";
        requestState.expiresAt = Date.now() + quoteRequestTtlMs;
        sendJson(response, 502, {
            error: requestState.adminEmailSent
                ? "Your request reached our team, but we couldn't send the confirmation email. Please try again."
                : "We couldn't send your request. Please try again later."
        });
    }
}

function handleRequest(request, response) {
    let pathname;
    try {
        pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    } catch {
        response.writeHead(400).end("Bad request");
        return;
    }

    if (pathname === "/api/quote") {
        handleQuoteRequest(request, response);
        return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
        response.writeHead(405, { Allow: "GET, HEAD" }).end("Method not allowed");
        return;
    }

    const relativePath = pathname === "/" ? "index.html" : pathname.slice(1);
    const filePath = path.resolve(root, relativePath);
    if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
        response.writeHead(403).end("Forbidden");
        return;
    }

    fs.stat(filePath, (statError, stats) => {
        const resolvedPath = !statError && stats.isDirectory()
            ? path.join(filePath, "index.html")
            : filePath;

        fs.readFile(resolvedPath, (readError, content) => {
            if (readError) {
                response.writeHead(readError.code === "ENOENT" ? 404 : 500).end("Not found");
                return;
            }

            response.writeHead(200, {
                "Content-Type": contentTypes[path.extname(resolvedPath).toLowerCase()] || "application/octet-stream",
                "X-Content-Type-Options": "nosniff"
            });
            response.end(request.method === "HEAD" ? undefined : content);
        });
    });
}

function startServer(port) {
    const server = http.createServer(handleRequest);
    server.once("error", (error) => {
        if (error.code === "EADDRINUSE" && port < firstPort + 20) {
            console.log(`Port ${port} is already in use; trying ${port + 1}...`);
            startServer(port + 1);
            return;
        }

        console.error(`Could not start the development server on port ${port}:`, error.message);
        process.exitCode = 1;
    });
    server.listen(port, "0.0.0.0", () => {
        console.log(`Ritavi Tours is running at http://ritavitours.localhost:${port}`);
    });
}

startServer(firstPort);
