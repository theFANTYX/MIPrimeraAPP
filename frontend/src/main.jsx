// Arranque de React
import { createRoot } from "react-dom/client";
import App from "./App";
import "./estilo.css";
import { tema } from "./util";

tema(); // aplica el tema guardado
// Los menús desplegables se cierran al tocar fuera o con Escape
const cerrarMenus = (fuera) => document.querySelectorAll("details.menu[open]").forEach((d) => { if (!d.contains(fuera)) d.open = false; });
document.addEventListener("pointerdown", (e) => cerrarMenus(e.target));
document.addEventListener("keydown", (e) => e.key === "Escape" && cerrarMenus(null));

createRoot(document.getElementById("root")).render(<App />);
