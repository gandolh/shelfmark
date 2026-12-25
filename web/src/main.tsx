import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "@fontsource-variable/public-sans";
import "@fontsource-variable/literata";
import "./styles/index.css";

import { App } from "./App";
import { startRouter } from "./router";
import { armFeedback } from "./scanner/feedback";

const root = document.getElementById("root");
if (root === null) throw new Error("index.html has no #root");

// iOS only lets Web Audio start inside a user gesture. Listening from the first
// load means the tap that opens the scanner already unlocks the beep.
armFeedback();
startRouter();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
