import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { installPerfReport } from "./lib/perfReport";

installPerfReport();

createRoot(document.getElementById("root")!).render(<App />);
