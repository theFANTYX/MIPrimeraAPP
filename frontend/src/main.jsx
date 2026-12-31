// Arranque de React
import { createRoot } from "react-dom/client";
import App from "./App";
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/600.css";
import "@fontsource/nunito/800.css";
import "./estilo.css";
import { animar, tema } from "./util";

tema(); // aplica el tema guardado
animar();
// Los menús desplegables se cierran al tocar fuera o con Escape
document.addEventListener("click", (e) => { if (e.detail > 1 && e.target.closest("button, a.boton")) { e.preventDefault(); e.stopPropagation(); } }, true);
const cerrarMenus = (fuera) => fuera?.closest?.(".guia") || document.querySelectorAll("details.menu[open]").forEach((d) => { if (!d.contains(fuera)) d.open = false; });
document.addEventListener("pointerdown", (e) => cerrarMenus(e.target));
document.addEventListener("keydown", (e) => e.key === "Escape" && cerrarMenus(null));

createRoot(document.getElementById("root")).render(<App />);
