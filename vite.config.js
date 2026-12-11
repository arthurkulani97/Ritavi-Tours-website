import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
    build: {
        rollupOptions: {
            input: {
                index: resolve(__dirname, "index.html"),
                about: resolve(__dirname, "about.html"),
                quote: resolve(__dirname, "quote.html"),
                johannesburgSoweto: resolve(__dirname, "johannesburg-soweto-tours.html"),
                pilanesbergSafaris: resolve(__dirname, "pilanesberg-safaris.html"),
                privateTours: resolve(__dirname, "private-tours.html")
            }
        }
    }
});
