// Calendario del mes y exportación a Google Calendar
import { useState } from "react";
import Form from "../componentes/Form";
import Cats from "../componentes/OpcionesCategoria";
import { clave, color, corta, dia, num } from "../util";
import EventosGoogle from "./EventosGoogle";


export default function Calendario({ todas, semestres, semestre, materias, conectado, hacer, api }) {
  const [mes, setMes] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [aviso, setAviso] = useState("1440");
  const [preguntar, setPreguntar] = useState(false);
  const [fechas, setFechas] = useState({});
  const [elegido, setElegido] = useState(null); // día tocado
  const [sem, setSem] = useState(semestre);
  const [mat, setMat] = useState("");
  const opciones = todas.filter((m) => m.semestre_id === Number(sem));
  const materia = opciones.find((m) => m.id === Number(mat));
  const tareas = materias.flatMap((m) => m.tareas.map((t) => ({ ...t, materia: m.nombre, mid: m.id })));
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
    <div>
      <div className="fila"><button className="suave" onClick={() => mover(-1)} aria-label="Mes anterior">‹</button><h2>{mes.toLocaleDateString("es-MX", { month: "long", year: "numeric" })}</h2><button className="suave" onClick={() => mover(1)} aria-label="Mes siguiente">›</button></div>
      <div className="mes">
        {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((d) => <b key={d}>{d}</b>)}
        {Array.from({ length: huecos }, (_, i) => <span key={`h${i}`} />)}
        {Array.from({ length: total }, (_, i) => {
          const hoy = clave(new Date(mes.getFullYear(), mes.getMonth(), i + 1));
          return <button key={hoy} data-dia={hoy} className={`dia ${hoy === clave(new Date()) ? "hoy" : ""} ${hoy === elegido ? "sel" : ""}`} onClick={() => setElegido(hoy)}>{i + 1}
            {tareas.filter((t) => t.fecha && dia(t.fecha) === hoy).map((t) => <small key={t.id} style={{ background: color(t.mid) }}>{t.titulo}</small>)}
          </button>;
        })}
      </div>
      {elegido && <section>
        <h3>{corta(elegido)}</h3>
        {!tareas.some((t) => dia(t.fecha) === elegido) && <><img className="personaje" src="/marca/rumbo-durmiendo.svg" width="90" alt="" /><p>Nada para este día.</p></>}
        {tareas.filter((t) => dia(t.fecha) === elegido).map((t) => <p key={t.id}>{t.titulo} ({t.materia}){t.entregada ? " ✔" : ""}</p>)}
        <Form boton="Crear actividad" onSend={(d) => hacer(() => api(`/materias/${materia.id}/tareas`, { titulo: d.titulo, puntos_max: Number(d.max), categoria_id: num(d.cat), fecha: elegido }), "Actividad creada")}>
          <select value={sem ?? ""} onChange={(e) => { setSem(e.target.value); setMat(""); }} aria-label="Semestre">{semestres.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
          <select name="materia" required value={mat} onChange={(e) => setMat(e.target.value)}><option value="">¿Materia?</option>{opciones.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
          <select name="cat"><Cats cats={materia?.categorias ?? []} /></select>
          <input name="titulo" placeholder="Nombre" required /> <input name="max" type="number" min="0" defaultValue="100" required aria-label="Puntos" />
        </Form>
      </section>}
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
    </div>
  );
}
