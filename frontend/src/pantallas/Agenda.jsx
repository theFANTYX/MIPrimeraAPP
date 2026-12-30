// Pendientes (de una o varias materias), revisados carta por carta
import Cartas from "../componentes/Cartas";
import { api } from "../api";
import { corta, pendiente } from "../util";

const pendientes = (materias) => materias.flatMap((m) => m.tareas.map((t) => ({ ...t, materia: m.nombre })))
  .filter(pendiente)
  .sort((a, b) => (a.fecha ?? "9999").localeCompare(b.fecha ?? "9999"));

export function BotonPendientes({ materias, abrir }) {
  const n = pendientes(materias).length;
  return <button className="suave" disabled={!n} onClick={abrir}>{n ? `Pendientes (${n})` : "Sin pendientes"}</button>;
}

export default function Pendientes({ materias, hacer, volver }) {
  const fin = (cambios) => { volver(); hacer(async () => { for (const c of cambios) await c(); }, "Guardado"); };
  const marcar = (datos) => (t) => () => api(`/tareas/${t.id}`, datos, "PATCH");
  return (
    <article className="pantalla">
      <button className="suave" onClick={volver}>‹ Volver</button>
      <h3>Pendientes</h3>
      <Cartas items={pendientes(materias)} cancelar={volver} alTerminar={fin}
        render={(t) => <><h3>{t.titulo}</h3><p>{t.materia}</p><p>{corta(t.fecha)}</p>{t.enlace && <a className="boton" href={t.enlace} target="_blank" rel="noreferrer">Ver en Classroom</a>}</>}
        acciones={{
          izq: { texto: "Sigue pendiente" },
          arriba: { texto: "Ignorar pendiente", hacer: marcar({ ignorada: true }) },
          der: { texto: "Ya la entregué", hacer: marcar({ entregada: true }) },
        }} />
    </article>
  );
}
