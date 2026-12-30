// Pantalla para llenar, una por una, calificaciones esperadas o reales
import { useState } from "react";
import { api } from "../api";

const sinNota = (materias) => materias.flatMap((m) => m.tareas.map((t) => ({ ...t, materia: m.nombre })))
  .filter((t) => t.calificacion === null);

export function BotonCalificar({ materias, abrir }) {
  return <button disabled={!sinNota(materias).length} onClick={abrir}>Calificar</button>;
}

export function Botones({ materias, abrir }) {
  const lista = sinNota(materias);
  if (!lista.length) return null;
  const faltan = lista.some((t) => t.esperada === null);
  return (
    <div className="fila">
      {faltan && <button onClick={() => abrir({ campo: "esperada" })}>Poner calificación esperada</button>}
      <button onClick={() => abrir({ campo: "calificacion" })}>Calificar</button>
      {!faltan && <button className="enlace" onClick={() => abrir({ campo: "esperada", todas: true })}>Rellenar esperadas de nuevo</button>}
    </div>
  );
}

export default function Llenar({ materias, hacer, campo, todas, volver }) {
  const lista = sinNota(materias);
  const esperada = campo === "esperada";
  const [cola, setCola] = useState(() => lista.filter((t) => !esperada || todas || t.esperada === null).map((t) => t.id));
  const [valor, setValor] = useState(null); // null = el máximo
  const [t, sig] = cola.map((id) => lista.find((x) => x.id === id)).filter(Boolean);

  const max = t?.puntos_max;
  const v = valor ?? max;
  const avanzar = () => { setCola((c) => c.filter((id) => id !== t.id)); setValor(null); };
  const guardar = async () => {
    if (await hacer(() => api(`/tareas/${t.id}`, { [campo]: v }, "PATCH"))) avanzar();
  };

  return (
    <article className="esperado">
      <button className="suave" onClick={volver}>‹ Volver</button>
      <section>
        <h3>{esperada ? "¿Cuánto esperas sacar?" : "¿Cuánto sacaste?"}</h3>
        {t ? <>
          <p><b>{t.titulo}</b><br />{t.materia}</p>
          <strong>{v} / {max}</strong>
          <div className="rango">
            <button className="suave" onClick={() => setValor(0)}>0</button>
            <input type="range" min="0" max={max} step={max <= 10 ? 0.1 : 1} value={v} aria-label="Calificación" onChange={(e) => setValor(Number(e.target.value))} />
            <button className="suave" onClick={() => setValor(max)}>{max}</button>
          </div>
          {sig && <p><small>Sigue: {sig.titulo} ({sig.materia})</small></p>}
          <button className="suave" onClick={avanzar}>Omitir</button>
          <button onClick={guardar}>{sig ? "Siguiente" : "Guardar y terminar"}</button>
        </> : <>
          <p>No quedan actividades por preguntar.</p>
          <button onClick={volver}>Listo</button>
        </>}
      </section>
      {esperada && <button className="enlace" onClick={() => { setCola(lista.map((x) => x.id)); setValor(null); }}>Rellenar todas de nuevo</button>}
    </article>
  );
}
