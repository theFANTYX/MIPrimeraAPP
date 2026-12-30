// Arranque de React
import { createRoot } from "react-dom/client";
import App from "./App";
import "./estilo.css";
import { tema } from "./util";

tema(); // aplica el tema guardado

createRoot(document.getElementById("root")).render(<App />);
