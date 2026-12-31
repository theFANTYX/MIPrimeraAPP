// Pantalla de promedios (escala de 10), para el semestre o para una materia
import Personaje from "../componentes/Personaje";
import { useEffect, useState } from "react";
import { escala } from "../util";

export const diez = (n) => (n === null || n === undefined ? null : Math.round(n * escala / 10) / 10);
const tono = (n) => (n === null ? "#64748b" : n < 6 ? "#c0392b" : n < 8 ? "#b7860b" : "#23864d");

// El número sube desde cero
function Numero({ valor }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let id, t0;
    const paso = (t) => { t0 ??= t; const a = Math.min((t - t0) / 1200, 1); setV((valor ?? 0) * (1 - (1 - a) ** 3)); if (a < 1) id = requestAnimationFrame(paso); };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [valor]);
  return valor === null ? "–" : v.toFixed(1);
}

// Confeti arriba de 9; fuegos artificiales con 10
function Fiesta({ n }) {
  if (n === null || n <= 9) return null;
  return <div className="fiesta" aria-hidden="true">
    {Array.from({ length: 60 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 15) / 10}s`, background: `hsl(${i * 47} 85% 55%)` }} />)}
    {n >= 10 && [[20, 25], [75, 20], [50, 45]].map(([x, y], f) => <span key={f} style={{ left: `${x}%`, top: `${y}%` }}>
      {Array.from({ length: 16 }, (_, i) => <b key={i} style={{ "--a": `${i * 22.5}deg`, animationDelay: `${f * 0.5}s`, background: `hsl(${f * 120 + 40} 90% 60%)` }} />)}
    </span>)}
  </div>;
}

export default function Resultado({ titulo, real, esperado, maximo, meta, volver, children }) {
  const logrado = meta != null && real !== null && real >= meta;
  return (
    <article>
      <button className="suave" onClick={volver}>‹ Volver</button>
      <h2>{titulo}</h2>
      <Fiesta n={real === null ? null : real * 10 / escala} />
      <Personaje n={logrado || (real !== null && real * 10 / escala > 9) ? "rumbo-celebrando" : "rumbo-explicando"} tam={120} />
      {logrado && <p className="logro">🎉 ¡Lograste tu meta de {meta}!</p>}
      {meta != null && !logrado && <p>Tu meta es {meta}{real !== null && `; te faltan ${(meta - real).toFixed(1)}`}.</p>}
      <div className="marcadores">
        {[["Promedio real", real, "lo que llevas en lo calificado"], ["Esperado", esperado, "calificado más lo que esperas"], ["Máximo", maximo, "si sacas todo en lo que falta"]].map(([n, v, d]) =>
          <div key={n} style={{ background: tono(v === null ? null : v * 10 / escala) }}><span>{n}</span><strong><Numero valor={v} /></strong><small>{d}</small></div>)}
      </div>
      {children}
    </article>
  );
}

// Barras para las estadísticas
export const Barras = ({ titulo, filas }) => filas.length > 0 && <section>
  <h3>{titulo}</h3>
  {filas.map((f) => <div key={f.id} className="barra-est"><span>{f.nombre}</span><b>{f.texto}</b><i style={{ width: `${f.ancho}%`, background: tono(f.nota) }} /></div>)}
</section>;
