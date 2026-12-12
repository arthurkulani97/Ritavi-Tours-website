const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname);
const firstPort = Number(process.env.PORT) || 5173;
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

function handleRequest(request, response) {
    let pathname;
    try {
        pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    } catch {
        response.writeHead(400).end("Bad request");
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
