// Círculo con "?" que abre una explicación; se cierra al tocar fuera
export default function Ayuda({ titulo, ritmo = "asomandose", children }) {
  return (
    <details className="menu ayuda">
      <summary aria-label={`Ayuda: ${titulo}`}>?</summary>
      <div><img className="personaje" src={`/marca/ritmo-${ritmo}.svg`} width="56" alt="" /><b>{titulo}</b>{children}</div>
    </details>
  );
}
