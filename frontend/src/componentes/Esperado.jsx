// "¿Cuánto esperas sacar?": una actividad a la vez, con barra deslizante
import { useState } from "react";
import { api } from "../api";

export default function Esperado({ materias, hacer }) {
  const sinNota = materias.flatMap((m) => m.tareas.map((t) => ({ ...t, materia: m.nombre })))
    .filter((t) => t.calificacion === null);
  const [cola, setCola] = useState(() => sinNota.filter((t) => t.esperada === null).map((t) => t.id));
  const [valor, setValor] = useState(null); // null = el máximo
  const quedan = cola.map((id) => sinNota.find((t) => t.id === id)).filter(Boolean);
  const [t, sig] = quedan;
  if (!sinNota.length) return null;

  const max = t?.puntos_max;
  const v = valor ?? max;
  const siguiente = async () => {
    const ok = await hacer(() => api(`/tareas/${t.id}`, { esperada: v }, "PATCH"));
    if (ok) { setCola((c) => c.filter((id) => id !== t.id)); setValor(null); }
  };

  return (
    <div className="esperado">
      <section>
        <h3>¿Cuánto esperas sacar?</h3>
        {t ? <>
          <p><b>{t.titulo}</b><br />{t.materia}</p>
          <strong>{v} / {max}</strong>
          <div className="rango">
            <button className="suave" onClick={() => setValor(0)}>0</button>
            <input type="range" min="0" max={max} step={max <= 10 ? 0.1 : 1} value={v} aria-label="Calificación esperada" onChange={(e) => setValor(Number(e.target.value))} />
            <button className="suave" onClick={() => setValor(max)}>{max}</button>
          </div>
          <button onClick={siguiente}>{sig ? `Siguiente: ${sig.titulo} (${sig.materia})` : "Guardar y terminar"}</button>
        </> : <p>Ya respondiste todas las actividades sin calificación.</p>}
      </section>
      <button className="enlace" onClick={() => { setCola(sinNota.map((x) => x.id)); setValor(null); }}>Rellenar todas de nuevo</button>
    </div>
  );
}
