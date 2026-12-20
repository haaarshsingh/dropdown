import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Self-hosted stand-ins for the two next/font/google faces the Windows 11 and
// Material scenes used (Open Sans and Roboto) — see fonts.css for how each is
// wired to a scene's font stack. Both scenes only ever render Latin UI text,
// so only the `latin` subset is pulled in — the bare `/400.css` etc. entry
// points re-export every subset (Cyrillic, Hebrew, Vietnamese, Math, ~40
// files), which would ship glyphs this app never uses.
import "@fontsource/open-sans/latin-400.css";
import "@fontsource/open-sans/latin-600.css";
import "@fontsource/roboto/latin-400.css";
import "@fontsource/roboto/latin-500.css";
import "@/components/dropdown-history/fonts.css";
import "@/index.css";
import App from "@/App.tsx";

const root = document.getElementById("root");
if (!root) throw new Error("#root element not found");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
