// Pantalla para llenar, una por una, calificaciones esperadas o reales
import Personaje from "./Personaje";
import { useEffect, useRef, useState } from "react";
import Barra from "./Barra";
import { api } from "../api";

const sinNota = (materias) => materias.flatMap((m) => m.tareas.map((t) => ({ ...t, materia: m.nombre, tope: (m.tope || 100) / 100 })))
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
      {!faltan && <button className="suave" onClick={() => abrir({ campo: "esperada", todas: true })}>Rellenar esperadas de nuevo</button>}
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
  // las respuestas se juntan y se guardan una sola vez al salir de la pantalla
  const respuestas = useRef({});
  useEffect(() => () => {
    const r = Object.entries(respuestas.current);
    if (r.length) hacer(async () => { for (const [id, v] of r) await api(`/tareas/${id}`, { [campo]: v }, "PATCH"); }, "Guardado");
  }, []);
  const avanzar = () => { setCola((c) => c.filter((id) => id !== t.id)); setValor(null); };
  const guardar = () => { respuestas.current[t.id] = v; if (sig) avanzar(); else volver(); };

  return (
    <article className="esperado">
      <button className="suave" onClick={volver}>‹ Volver</button>
      <section>
        <h3>{esperada ? "¿Cuánto esperas sacar?" : "¿Cuánto sacaste?"}</h3>
        {t ? <>
          <p><b>{t.titulo}</b><br />{t.materia}</p>
          <p className="pista">{esperada ? "Es una estimación: no cambia tu promedio real." : "Si aún no te la dan, toca Omitir."} Se guarda al terminar o al salir.</p>
          <Barra key={t.id} value={max} max={Math.round(max * t.tope * 100) / 100} step={max <= 10 ? 0.1 : 1} label={`de ${max}`} onChange={setValor} />
          {sig && <p><small>Sigue: {sig.titulo} ({sig.materia})</small></p>}
          <button className="suave" onClick={avanzar}>Omitir</button>
          <button onClick={guardar}>{sig ? "Siguiente" : "Guardar y terminar"}</button>
        </> : <>
          <Personaje n="rumbo-calmado" tam={110} />
          <p>¡Todo al día! No queda nada por preguntar.</p>
          <button onClick={volver}>Listo</button>
        </>}
      </section>
      {esperada && <button className="suave" onClick={() => { setCola(lista.map((x) => x.id)); setValor(null); }}>Rellenar todas de nuevo</button>}
    </article>
  );
}
