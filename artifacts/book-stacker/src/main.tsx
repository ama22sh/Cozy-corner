import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { installPerfReport } from "./lib/perfReport";
import { startCloudSync } from "./lib/cloud";
import { startServerConfig } from "./lib/serverConfig";

installPerfReport();
startCloudSync();
startServerConfig();

createRoot(document.getElementById("root")!).render(<App />);
