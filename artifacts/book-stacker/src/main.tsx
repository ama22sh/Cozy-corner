import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { installPerfReport } from "./lib/perfReport";
import { startCloudSync } from "./lib/cloud";
import { startServerConfig } from "./lib/serverConfig";

// When all the game's code has loaded and run (ms since the page started).
const codeReadyMs = performance.now();
installPerfReport(5000, codeReadyMs);
startCloudSync();
startServerConfig();

createRoot(document.getElementById("root")!).render(<App />);
