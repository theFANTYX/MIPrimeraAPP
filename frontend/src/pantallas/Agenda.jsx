// Pendientes del semestre, revisados carta por carta
import { useState } from "react";
import Cartas from "../componentes/Cartas";
import { corta, pendiente } from "../util";

export default function Agenda({ materias, hacer, api }) {
  const [abierto, setAbierto] = useState(false);
  const lista = materias.flatMap((m) => m.tareas.map((t) => ({ ...t, materia: m.nombre })))
    .filter(pendiente)
    .sort((a, b) => (a.fecha ?? "9999").localeCompare(b.fecha ?? "9999"));
  const fin = (cambios) => { setAbierto(false); hacer(async () => { for (const c of cambios) await c(); }, "Guardado"); };

  if (!abierto) return <button className="suave" disabled={!lista.length} onClick={() => setAbierto(true)}>{lista.length ? `Pendientes (${lista.length})` : "Sin pendientes"}</button>;
  return <Cartas items={lista} cancelar={() => setAbierto(false)} alTerminar={fin}
    render={(t) => <><h3>{t.titulo}</h3><p>{t.materia}</p><p>{corta(t.fecha)}</p>{t.enlace && <a href={t.enlace} target="_blank" rel="noreferrer">Abrir en Classroom</a>}</>}
    acciones={{
      izq: { texto: "Sigue pendiente" },
      arriba: { texto: "Ignorar pendiente", hacer: (t) => () => api(`/tareas/${t.id}`, { ignorada: true }, "PATCH") },
      der: { texto: "Ya la entregué", hacer: (t) => () => api(`/tareas/${t.id}`, { entregada: true }, "PATCH") },
    }} />;
}
