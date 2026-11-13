import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import { App } from "./App";
import { normalizeLegacyPage } from "./lib/site-navigation";
import "./index.css";
import "./layout.css";

normalizeLegacyPage();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user" transition={{ duration: 0.18 }}>
      <App />
    </MotionConfig>
  </StrictMode>,
);
