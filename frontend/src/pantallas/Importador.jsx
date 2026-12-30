import { useEffect, useState } from "react";
import Cartas from "../componentes/Cartas";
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
  const [listo, setListo] = useState(false); // ya se muestran las cartas
  const [cats, setCats] = useState({}); // actividad -> categoría elegida

  const conCategorias = (pendientes ?? []).filter((m) => m.categorias.length)
    .flatMap((m) => m.actividades.map((a) => ({ ...a, materia: m.materia, categorias: m.categorias })));
  const guardar = async (categorias) => {
    await api("/importar/actividades", { categorias });
    cerrar();
  };
  const pasoDos = async (elecciones) => {
    const p = await api("/importar/materias", {
      semestre_id: semestre,
      nunca: Object.keys(elecciones).filter((k) => elecciones[k] === "nunca"),
      elecciones: Object.fromEntries(Object.entries(elecciones).filter(([, v]) => v !== "omitir" && v !== "nunca")),
    });
    if (!p.length) return guardar({}); // nada nuevo que preguntar
    setCats(Object.fromEntries(p.flatMap((m) => m.actividades.map((a) => [a.id, a.sugerida]))));
    setPendientes(p);
  };
  useEffect(() => {
    hacer(async () => {
      const o = await api(`/importar/opciones?semestre_id=${semestre}`);
      if (!o.cursos_nuevos.length) return pasoDos({});
      setMaterias(Object.fromEntries(o.cursos_nuevos.map((c) => [c.id, c.borrada ? "falta" : c.sugerida])));
      setLibres(o.materias_libres);
      setCursos(o.cursos_nuevos);
    });
  }, []);

  return (
    <section>
      <button onClick={cerrar}>Cancelar</button>
      {pendientes ? <>
        <h3>Paso 2: organiza tus actividades</h3>
        {pendientes.filter((m) => !m.categorias.length).map((m) => <div key={m.id}>
          <p>{m.materia} no tiene categorías. Crea una si quieres repartir sus actividades.</p>
          <Form boton="Crear categoría" onSend={(d) => hacer(async () => {
            const c = await api(`/materias/${m.id}/categorias`, { nombre: d.nombre, porcentaje: Number(d.porcentaje) });
            setPendientes((p) => p.map((x) => x.id === m.id ? { ...x, categorias: [c] } : x));
          })}>
            <input name="nombre" placeholder="Nueva categoría" required /> <input name="porcentaje" type="number" min="0" max="100" placeholder="% (opcional)" />
          </Form>
        </div>)}
        {listo ? <Cartas items={conCategorias} cancelar={cerrar}
          alTerminar={(r) => hacer(() => guardar(Object.fromEntries(r)), "Importado")}
          render={(a) => <><h3>{a.titulo}</h3><p>{a.materia}</p>
            <select value={cats[a.id] ?? ""} onChange={(e) => setCats({ ...cats, [a.id]: num(e.target.value) })}><Cats cats={a.categorias} /></select></>}
          acciones={{
            izq: { texto: "Sin categoría", hacer: (a) => [a.id, null] },
            arriba: { texto: "Saltar" },
            der: { texto: "Usar la elegida", hacer: (a) => [a.id, cats[a.id] ?? null] },
          }} />
          : <button onClick={() => (conCategorias.length ? setListo(true) : hacer(() => guardar({}), "Importado"))}>Continuar</button>}
      </> : cursos && <>
        <h3>Paso 1: ¿ya tenías alguna de estas materias?</h3>
        {cursos.map((c) => <div key={c.id}>{c.nombre}{" "}
          {c.borrada ? <select value={materias[c.id] ?? ""} onChange={(e) => setMaterias({ ...materias, [c.id]: e.target.value || null })}>
            <option value="falta" disabled>La borraste, ¿qué hago?</option>
            <option value="">Crearla de nuevo</option>
            <option value="nunca">No volver a mostrarla</option>
          </select> : <select value={materias[c.id] ?? ""} onChange={(e) => setMaterias({ ...materias, [c.id]: e.target.value === "omitir" ? "omitir" : num(e.target.value) })}>
            <option value="">No, crear nueva</option>
            <option value="omitir">No importar en este semestre</option>
            {libres.map((m) => <option key={m.id} value={m.id}>Sí: {m.nombre}</option>)}
          </select>}
        </div>)}
        <button disabled={Object.values(materias).includes("falta")} onClick={() => hacer(() => pasoDos(materias))}>Siguiente</button>
      </>}
    </section>
  );
}
