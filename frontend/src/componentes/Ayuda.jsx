// Círculo con "?" que abre una explicación; se cierra al tocar fuera
export default function Ayuda({ titulo, children }) {
  return (
    <details className="menu ayuda">
      <summary aria-label={`Ayuda: ${titulo}`}>?</summary>
      <div><b>{titulo}</b>{children}</div>
    </details>
  );
}
