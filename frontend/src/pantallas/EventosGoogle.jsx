// Cambios hechos en Google Calendar y eventos que puedes convertir en actividad
import { useEffect, useState } from "react";

function Evento({ e, materias, semestres, agregar }) {
  const [semestre, setSemestre] = useState("");
  const [materia, setMateria] = useState("");
  const [categoria, setCategoria] = useState("");
  const cats = materias.find((m) => m.id === Number(materia))?.categorias ?? [];
  return (
    <div>
      <b>{e.titulo}</b> ({e.id.startsWith("gtask:") ? "tarea" : "evento"}, {e.fecha?.slice(0, 10) ?? "sin fecha"}){" "}
      <select value={semestre} onChange={(x) => { setSemestre(x.target.value); setMateria(""); setCategoria(""); }}>
        <option value="">¿Semestre?</option>
        {semestres.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select>
      <select value={materia} disabled={!semestre} onChange={(x) => { setMateria(x.target.value); setCategoria(""); }}>
        <option value="">¿Materia?</option>
        {materias.filter((m) => m.semestre_id === Number(semestre)).map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
      </select>
      <select value={categoria} disabled={!materia} onChange={(x) => setCategoria(x.target.value)}>
        <option value="">Sin categoría</option>
        {cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
      </select>
      <button disabled={!materia} onClick={() => agregar({ evento_id: e.id, materia_id: Number(materia), categoria_id: categoria ? Number(categoria) : null })}>Hacer actividad</button>
    </div>
  );
}

export default function EventosGoogle({ materias, semestres, hacer, api }) {
  const [eventos, setEventos] = useState(null);
  const traer = (crear) => hacer(async () => {
    const r = await api(`/calendario/traer?crear=${crear}`, null, "POST");
    setEventos(r.eventos);
    return r.avisos.join(". ");
  });
  useEffect(() => { traer(false); }, []); // al abrir, revisa si cambiaste algo

  return (
    <div>
      <button onClick={() => traer(true)}>Traer cambios de mi calendario</button>
      {eventos?.length === 0 && <p>No hay eventos ni tareas nuevas en «Mis calificaciones».</p>}
      {eventos?.map((e) => <Evento key={e.id} e={e} materias={materias} semestres={semestres}
        agregar={(d) => hacer(async () => {
          await api("/calendario/adoptar", d);
          setEventos((l) => l.filter((x) => x.id !== d.evento_id));
          return "Actividad creada";
        })} />)}
    </div>
  );
}
