const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const nodemailer = require("nodemailer");

const root = path.resolve(__dirname);
const firstPort = Number(process.env.PORT) || 5173;
const quoteRecipient = "ritavitours@outlook.com";
const maxQuoteBodyBytes = 16 * 1024;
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
    const tour = typeof payload.tour === "string" ? payload.tour.trim() : "";
    const message = typeof payload.message === "string" ? payload.message.trim() : "";

    if (
        !name ||
        !email ||
        !message ||
        name.length > 100 ||
        email.length > 254 ||
        phone.length > 40 ||
        tour.length > 150 ||
        message.length > 5000 ||
        /[\r\n]/.test(name) ||
        /[\r\n]/.test(email) ||
        /[\r\n]/.test(tour) ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
        sendJson(response, 400, { error: "Please check the required fields and try again." });
        return;
    }

    const smtpHost = process.env.SMTP_HOST && process.env.SMTP_HOST.trim();
    const smtpUser = process.env.SMTP_USER && process.env.SMTP_USER.trim();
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
        sendJson(response, 503, { error: "Quote requests are temporarily unavailable. Please email us directly." });
        return;
    }

    const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure,
        auth: { user: smtpUser, pass: smtpPass },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000
    });

    try {
        await transporter.sendMail({
            from: process.env.SMTP_FROM || smtpUser,
            to: quoteRecipient,
            replyTo: email,
            subject: "New quote request from the Ritavi Tours website",
            text: [
                `Name: ${name}`,
                `Email: ${email}`,
                `Phone: ${phone || "Not provided"}`,
                `Tour: ${tour || "Not specified"}`,
                "",
                "Message:",
                message
            ].join("\n")
        });
        sendJson(response, 200, { message: "Your quote request has been sent." });
    } catch (error) {
        console.error("Quote request email delivery failed:", error);
        sendJson(response, 502, { error: "We couldn't send your request. Please email us directly." });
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
