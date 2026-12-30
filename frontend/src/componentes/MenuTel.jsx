// Menú de tres líneas: solo en teléfono
import Icono from "./Icono";

export default function MenuTel({ children }) {
  return (
    <details className="menu hamburguesa solo-tel">
      <summary aria-label="Más opciones"><Icono n="menu" /></summary>
      <div onClick={(e) => { if (e.target.closest("button")) e.currentTarget.parentElement.open = false; }}>{children}</div>
    </details>
  );
}
