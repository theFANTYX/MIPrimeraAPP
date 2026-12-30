import { useEffect, useState } from "react";
import Cartas from "../componentes/Cartas";
import Cats from "../componentes/OpcionesCategoria";
import Barra from "../componentes/Barra";
import Form from "../componentes/Form";
import { api } from "../api";
import { num } from "../util";

// Asistente de importación: primero pregunta por las materias, luego por las actividades
export default function Importador({ hacer, cerrar, semestre }) {
  const [cursos, setCursos] = useState(null); // paso 1
  const [libres, setLibres] = useState([]);
  const [pendientes, setPendientes] = useState(null); // paso 2
  const [listo, setListo] = useState(false); // ya toca organizar actividades
  const [sinCat, setSinCat] = useState([]); // materias sin categorías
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
    const sin = p.filter((m) => !m.categorias.length);
    setSinCat(sin);
    setListo(!sin.length);
    setPendientes(p);
  };
  useEffect(() => { if (listo && !conCategorias.length) hacer(() => guardar({}), "Importado"); }, [listo]);
  useEffect(() => {
    hacer(async () => {
      const o = await api(`/importar/opciones?semestre_id=${semestre}`);
      if (!o.cursos_nuevos.length) return pasoDos({});
      setLibres(o.materias_libres);
      setCursos(o.cursos_nuevos);
    });
  }, []);

  const opcion = (elegir, curso, valor, texto, principal) => <button key={texto} className={principal ? "" : "suave"} onClick={() => elegir([curso, valor])}>{texto}</button>;

  return (
    <article className="pantalla">
      <button className="suave" onClick={cerrar}>‹ Cancelar</button>
      {pendientes ? <>
        <h3>Paso 2: organiza tus actividades</h3>
        {!listo ? <Cartas key="cat" items={sinCat} sinGuardar alTerminar={() => setListo(true)}
          render={(m, elegir) => <>
            <h3>{m.materia}</h3><p>No tiene categorías. Crea una si quieres.</p>
            <Form boton="Crear categoría" onSend={async (d) => {
              const ok = await hacer(async () => {
                const c = await api(`/materias/${m.id}/categorias`, { nombre: d.nombre, porcentaje: Number(d.porcentaje) });
                setPendientes((p) => p.map((x) => x.id === m.id ? { ...x, categorias: [c] } : x));
              });
              if (ok) elegir();
            }}>
              <input name="nombre" placeholder="Nueva categoría" required /> <Barra name="porcentaje" label="Porcentaje (opcional)" />
            </Form>
            <button className="suave" onClick={() => elegir()}>Saltar</button>
          </>} />
          : conCategorias.length > 0 && <Cartas key="act" items={conCategorias} cancelar={cerrar}
            alTerminar={(r) => hacer(() => guardar(Object.fromEntries(r)), "Importado")}
            render={(a) => <><h3>{a.titulo}</h3><p>{a.materia}</p>
              <select value={cats[a.id] ?? ""} onChange={(e) => setCats({ ...cats, [a.id]: num(e.target.value) })}><Cats cats={a.categorias} /></select></>}
            acciones={{
              izq: { texto: "Sin categoría", hacer: (a) => [a.id, null] },
              arriba: { texto: "Saltar" },
              der: { texto: "Usar la elegida", hacer: (a) => [a.id, cats[a.id] ?? null] },
            }} />}
      </> : cursos && <>
        <h3>Paso 1: ¿ya tenías alguna de estas materias?</h3>
        <Cartas items={cursos} sinGuardar alTerminar={(r) => hacer(() => pasoDos(Object.fromEntries(r)))}
          render={(c, elegir) => <>
            <h3>{c.nombre}</h3>
            {c.borrada && <p>Ya habías borrado esta materia.</p>}
            <div className="opciones">
              {c.borrada ? [opcion(elegir, c.id, null, "Crearla de nuevo", true), opcion(elegir, c.id, "nunca", "No volver a mostrarla")]
                : [opcion(elegir, c.id, null, "No, crear nueva", true),
                  ...libres.map((m) => opcion(elegir, c.id, m.id, `Sí: ${m.nombre}`)),
                  opcion(elegir, c.id, "omitir", "No importar en este semestre")]}
            </div>
          </>} />
      </>}
    </article>
  );
}
