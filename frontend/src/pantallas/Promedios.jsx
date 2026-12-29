// Promedio general del semestre: media de las materias que tienen dato
export default function Promedios({ materias }) {
  const media = (k) => {
    const v = materias.map((m) => m.promedios[k]).filter((n) => n !== null);
    return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : "–";
  };
  return (
    <div className="promedios">
      <p>Promedio real</p><strong>{media("real")}</strong>
      <div>{[["esperado", "Esperado"], ["maximo", "Máximo"], ["asegurado", "Asegurado"]].map(([k, n]) => <span key={k}><b>{media(k)}</b>{n}</span>)}</div>
      <small>En el esperado, lo que no tiene calificación esperada vale 0.</small>
    </div>
  );
}
