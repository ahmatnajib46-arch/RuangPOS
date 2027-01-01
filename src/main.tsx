import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App";
import "@fontsource/marcellus/400.css";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/noto-emoji/400.css";
import "./style.css";
import { applyTheme, initialTheme } from "./lib/theme";

applyTheme(initialTheme());
window.addEventListener("unhandledrejection", event => {
  alert(`Terjadi kesalahan, perubahan mungkin belum tersimpan.\n${event.reason?.message ?? event.reason}`);
});

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
