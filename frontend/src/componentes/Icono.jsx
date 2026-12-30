// Iconos de trazo redondeado y logotipo de Rumbo
const TRAZOS = {
  menu: "M5 7h14M5 12h14M5 17h14",
  flecha: "M6 9l6 6 6-6", puntos: "M12 5h.01M12 12h.01M12 19h.01", mas: "M12 5v14M5 12h14",
  materias: "M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 21V5", calendario: "M4 6h16v15H4zM4 10h16M8 3v5M16 3v5",
};
export default function Icono({ n }) {
  return <svg className="icono" viewBox="0 0 24 24" aria-hidden="true"><path d={TRAZOS[n]} /></svg>;
}
export function Marca() {
  return (
    <span className="marca">
      <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="10" fill="#a9d2f5" /><path d="M23 9l-5 14-3-6-6-3z" fill="#1d3557" stroke="#1d3557" strokeWidth="2" strokeLinejoin="round" /></svg>
      Rumbo
    </span>
  );
}
