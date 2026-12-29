// Cambios hechos en Google, y eventos o tareas nuevas para convertir en actividad
import { useEffect, useState } from "react";
import Cartas from "../componentes/Cartas";

export default function EventosGoogle({ materias, semestres, hacer, api }) {
  const [eventos, setEventos] = useState([]);
  const [eleccion, setEleccion] = useState({}); // id -> {semestre, materia, categoria}
  const traer = (crear) => hacer(async () => {
    const r = await api(`/calendario/traer?crear=${crear}`, null, "POST");
    setEventos(r.eventos);
    return r.avisos.join(". ") || (crear && !r.eventos.length ? "Nada nuevo en Google" : "");
  });
  useEffect(() => { traer(false); }, []);
  const de = (e) => eleccion[e.id] ?? {};
  const poner = (e, c) => setEleccion({ ...eleccion, [e.id]: { ...de(e), ...c } });

  if (!eventos.length) return <button className="suave" onClick={() => traer(true)}>Traer cambios de Google</button>;
  return <Cartas items={eventos} cancelar={() => setEventos([])}
    alTerminar={(r) => { setEventos([]); hacer(async () => { for (const f of r) await f(); }, "Guardado"); }}
    render={(e) => <>
      <h3>{e.titulo}</h3><p>{e.fecha?.slice(0, 10) ?? "Sin fecha"}</p>
      <select value={de(e).semestre ?? ""} onChange={(x) => poner(e, { semestre: x.target.value, materia: "", categoria: "" })}>
        <option value="">¿Semestre?</option>{semestres.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select>
      <select value={de(e).materia ?? ""} onChange={(x) => poner(e, { materia: x.target.value, categoria: "" })}>
        <option value="">¿Materia?</option>{materias.filter((m) => m.semestre_id === Number(de(e).semestre)).map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select>
      <select value={de(e).categoria ?? ""} onChange={(x) => poner(e, { categoria: x.target.value })}>
        <option value="">Sin categoría</option>{materias.find((m) => m.id === Number(de(e).materia))?.categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
      {!de(e).materia && <p><small>Elige la materia para poder agregarla.</small></p>}
    </>}
    acciones={{
      izq: { texto: "Omitir" },
      arriba: { texto: "Después" },
      der: {
        texto: "Hacer actividad", puede: (e) => !!de(e).materia,
        hacer: (e) => { const d = de(e); return () => api("/calendario/adoptar", { evento_id: e.id, materia_id: Number(d.materia), categoria_id: d.categoria ? Number(d.categoria) : null }); },
      },
    }} />;
}
