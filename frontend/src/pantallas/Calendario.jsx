// Calendario del mes y exportación a Google Calendar
import { useState } from "react";
import EventosGoogle from "./EventosGoogle";

const clave = (d) => d.toLocaleDateString("en-CA"); // AAAA-MM-DD en hora local
const dia = (f) => (f.includes("T") ? clave(new Date(f)) : f);

export default function Calendario({ todas, semestres, materias, conectado, hacer, api }) {
  const [mes, setMes] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [aviso, setAviso] = useState("1440");
  const [preguntar, setPreguntar] = useState(false);
  const [fechas, setFechas] = useState({});
  const tareas = materias.flatMap((m) => m.tareas.map((t) => ({ ...t, materia: m.nombre })));
  // Solo las manuales: las de Classroom ya las pone Classroom
  const sinFecha = tareas.filter((t) => !t.externo_id && !t.fecha && !t.entregada);
  const huecos = (mes.getDay() + 6) % 7; // la semana empieza en lunes
  const total = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
  const mover = (n) => setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1));

  const subir = () => hacer(async () => {
    for (const [id, fecha] of Object.entries(fechas)) if (fecha) await api(`/tareas/${id}`, { fecha }, "PATCH");
    const r = await api("/calendario/sincronizar", { aviso: aviso === "" ? null : Number(aviso) });
    setPreguntar(false);
    setFechas({});
    return `Calendario: ${r.nuevos} nuevos, ${r.actualizados} actualizados, ${r.sin_cambios} sin cambios, ${r.quitados} quitados` +
      (r.repetidas ? `. ${r.repetidas} repetidas no se subieron.` : ".") + r.avisos.map((a) => ` ${a}.`).join("");
  });

  return (
    <details open>
      <summary><b>Calendario</b></summary>
      <p><button onClick={() => mover(-1)}>‹</button> {mes.toLocaleDateString("es-MX", { month: "long", year: "numeric" })} <button onClick={() => mover(1)}>›</button></p>
      <div className="mes">
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => <b key={i}>{d}</b>)}
        {Array.from({ length: huecos }, (_, i) => <span key={`h${i}`} />)}
        {Array.from({ length: total }, (_, i) => {
          const hoy = clave(new Date(mes.getFullYear(), mes.getMonth(), i + 1));
          return <span key={hoy} className={hoy === clave(new Date()) ? "hoy" : ""}>{i + 1}
            {tareas.filter((t) => t.fecha && dia(t.fecha) === hoy).map((t) => <small key={t.id} title={`${t.titulo} (${t.materia})`}>{t.entregada ? "✔ " : ""}{t.titulo}</small>)}
          </span>;
        })}
      </div>
      {conectado ? <p>
        <label>Recordarme <select value={aviso} onChange={(e) => setAviso(e.target.value)}>
          <option value="">sin aviso</option><option value="60">1 hora antes</option><option value="1440">1 día antes</option><option value="4320">3 días antes</option><option value="10080">1 semana antes</option>
        </select></label>{" "}
        <button onClick={() => (sinFecha.length ? setPreguntar(true) : subir())}>Exportar cambios a Google Calendar</button>{" "}
        <a href="https://calendar.google.com" target="_blank" rel="noreferrer">Abrir Google Calendar</a>
      </p> : <p>Conecta tu cuenta de Google para exportar.</p>}
      {conectado && <EventosGoogle materias={todas} semestres={semestres} hacer={hacer} api={api} />}
      {preguntar && <section>
        <p>Estas tareas no tienen fecha. Ponles una si quieres subirlas; las vacías no se suben.</p>
        {sinFecha.map((t) => <div key={t.id}>{t.titulo} ({t.materia}){" "}
          <input type="date" value={fechas[t.id] ?? ""} onChange={(e) => setFechas({ ...fechas, [t.id]: e.target.value })} />
        </div>)}
        <button onClick={subir}>Subir</button> <button onClick={() => setPreguntar(false)}>Cancelar</button>
      </section>}
    </details>
  );
}
