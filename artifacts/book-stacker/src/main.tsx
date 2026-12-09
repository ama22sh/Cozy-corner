import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { installPerfReport } from "./lib/perfReport";
import { startCloudSync } from "./lib/cloud";

installPerfReport();
startCloudSync();

createRoot(document.getElementById("root")!).render(<App />);
