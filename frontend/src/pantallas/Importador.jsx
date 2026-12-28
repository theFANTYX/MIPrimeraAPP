import { useEffect, useState } from "react";
import Cats from "../componentes/OpcionesCategoria";
import Form from "../componentes/Form";
import { api } from "../api";
import { num } from "../util";

// Asistente de importación: primero pregunta por las materias, luego por las actividades
export default function Importador({ hacer, cerrar, semestre }) {
  const [cursos, setCursos] = useState(null); // paso 1
  const [libres, setLibres] = useState([]);
  const [pendientes, setPendientes] = useState(null); // paso 2
  const [materias, setMaterias] = useState({}); // curso -> materia elegida
  const [cats, setCats] = useState({}); // actividad -> categoría elegida

  const guardar = async (categorias) => {
    await api("/importar/actividades", { categorias });
    cerrar();
  };
  const pasoDos = async (elecciones) => {
    const p = await api("/importar/materias", {
      semestre_id: semestre,
      elecciones: Object.fromEntries(Object.entries(elecciones).filter(([, v]) => v !== "omitir")),
    });
    if (!p.length) return guardar({}); // nada nuevo que preguntar
    setCats(Object.fromEntries(p.flatMap((m) => m.actividades.map((a) => [a.id, a.sugerida]))));
    setPendientes(p);
  };
  useEffect(() => {
    hacer(async () => {
      const o = await api(`/importar/opciones?semestre_id=${semestre}`);
      if (!o.cursos_nuevos.length) return pasoDos({});
      setMaterias(Object.fromEntries(o.cursos_nuevos.map((c) => [c.id, c.sugerida])));
      setLibres(o.materias_libres);
      setCursos(o.cursos_nuevos);
    });
  }, []);

  return (
    <section>
      <button onClick={cerrar}>Cancelar</button>
      {pendientes ? <>
        <h3>Paso 2: organiza tus actividades</h3>
        {pendientes.map((m) => <div key={m.id}>
          <h4>{m.materia}</h4>
          {m.categorias.length === 0 ? <p>Esta materia aún no tiene categorías, así que sus {m.actividades.length} actividades valdrán según sus puntos. Si quieres separarlas (tareas, exámenes…), crea categorías aquí; si no, solo guarda.</p>
            : m.actividades.map((a) => <div key={a.id}>{a.titulo}{" "}
              <select value={cats[a.id] ?? ""} onChange={(e) => setCats({ ...cats, [a.id]: num(e.target.value) })}><Cats cats={m.categorias} /></select>
            </div>)}
          <Form boton="Crear categoría" onSend={(d) => hacer(async () => {
            const c = await api(`/materias/${m.id}/categorias`, { nombre: d.nombre, porcentaje: Number(d.porcentaje) });
            setPendientes((p) => p.map((x) => x.id === m.id ? { ...x, categorias: [...x.categorias, c] } : x));
          })}>
            <input name="nombre" placeholder="Nueva categoría" required /> <input name="porcentaje" type="number" min="0" max="100" step="any" placeholder="%" required style={{ width: 70 }} />
          </Form>
        </div>)}
        <button onClick={() => hacer(() => guardar(cats), "Importado")}>Guardar todo</button>
      </> : cursos && <>
        <h3>Paso 1: ¿ya tenías alguna de estas materias?</h3>
        {cursos.map((c) => <div key={c.id}>{c.nombre}{" "}
          <select value={materias[c.id] ?? ""} onChange={(e) => setMaterias({ ...materias, [c.id]: e.target.value === "omitir" ? "omitir" : num(e.target.value) })}>
            <option value="">No, crear nueva</option>
            <option value="omitir">No importar en este semestre</option>
            {libres.map((m) => <option key={m.id} value={m.id}>Sí: {m.nombre}</option>)}
          </select>
        </div>)}
        <button onClick={() => hacer(() => pasoDos(materias))}>Siguiente</button>
      </>}
    </section>
  );
}
