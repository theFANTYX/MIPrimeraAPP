import { confirmar } from "../dialogos";
import Ayuda from "../componentes/Ayuda";
import { useEffect, useMemo, useRef, useState } from "react";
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
  const [creando, setCreando] = useState(null); // actividad para la que se crea categoría
  const [ultima, setUltima] = useState({}); // materia -> categoría recién creada
  const [cats, setCats] = useState({}); // actividad -> categoría elegida

  const conCategorias = (pendientes ?? [])
    .flatMap((m) => m.actividades.map((a) => ({ ...a, mid: m.id, materia: m.materia, categorias: m.categorias })));
  const elegida = (a) => (a.id in cats ? cats[a.id] : a.sugerida ?? ultima[a.mid] ?? a.categorias[0]?.id ?? null);
  // Se crea al momento (hace falta su id), sin pantalla de carga
  const crear = async (mid, d) => {
    const c = await api(`/materias/${mid}/categorias`, { nombre: d.nombre, porcentaje: Number(d.porcentaje) });
    setPendientes((p) => p.map((x) => x.id === mid ? { ...x, categorias: [...x.categorias, c] } : x));
    setUltima((u) => ({ ...u, [mid]: c.id }));
    return c;
  };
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

  const opcion = (elegir, curso, valor, texto, principal) => <button key={texto} className={principal ? "" : "suave"} onClick={async () => (valor !== "nunca" || (await confirmar("Ya no te preguntaremos por esta materia. ¿Seguro?"))) && elegir([curso, valor])}>{texto}</button>;

  const nueva = useRef();
  nueva.current = crear;
  // componente estable para que el formulario no se borre al redibujar
  const NuevaCategoria = useMemo(() => function NuevaCategoria({ mid, lista }) {
    const [error, setError] = useState("");
    return <><Form boton="Crear categoría" onSend={async (d) => {
      try { const c = await nueva.current(mid, d); setError(""); lista?.(c); return true; }
      catch (e) { setError(e.message); return false; }
    }}>
      <input name="nombre" placeholder="Nueva categoría" required /> <Barra name="porcentaje" label="Porcentaje (opcional)" />
    </Form>{error && <p className="falla">{error}</p>}</>;
  }, []);

  return (
    <article className="pantalla">
      <button className="suave" onClick={async () => (await confirmar("¿Seguro que quieres cancelar la importación? Las materias que ya se crearon se quedan.")) && cerrar()}>‹ Cancelar</button>
      {pendientes ? <>
        <h3>Paso 2: organiza tus actividades</h3>
        <p className="pista">Desliza o usa los botones. Hacia arriba creas otra categoría.</p>
        {!listo ? <Cartas key="cat" items={sinCat} sinGuardar alTerminar={() => setListo(true)}
          render={(m, elegir) => {
            const hechas = pendientes.find((x) => x.id === m.id).categorias;
            return <>
              <h3>{m.materia}</h3><p>{hechas.length ? `Categorías: ${hechas.map((c) => c.nombre).join(", ")}` : "No tiene categorías. Crea las que quieras."}</p>
              <NuevaCategoria mid={m.id} />
              <button className="suave" onClick={() => elegir()}>{hechas.length ? "Continuar" : "Saltar"}</button>
            </>;
          }} />
          : conCategorias.length > 0 && <Cartas key="act" items={conCategorias} cancelar={async () => (await confirmar("¿Seguro que quieres cancelar la importación?")) && cerrar()}
            alTerminar={(r) => hacer(() => guardar(Object.fromEntries(r)), "Importado")}
            render={(a, elegir) => <><h3>{a.titulo}</h3><p>{a.materia}</p>
              <select value={elegida(a) ?? ""} onChange={(e) => setCats({ ...cats, [a.id]: num(e.target.value) })}><Cats cats={a.categorias} /></select>
              {creando === a.id && <NuevaCategoria mid={a.mid} lista={(c) => { setCreando(null); setCats((x) => ({ ...x, [a.id]: c.id })); elegir([a.id, c.id]); }} />}</>}
            acciones={{
              izq: { texto: "Sin categoría", hacer: (a) => [a.id, null] },
              arriba: { texto: "Crear categoría", puede: (a) => { setCreando(a.id); return false; } },
              der: { texto: "Siguiente", hacer: (a) => [a.id, elegida(a)] },
            }} />}
      </> : cursos && <>
        <h3>Paso 1: ¿ya tenías alguna de estas materias?</h3>
        <p className="pista">Así no se duplican. <Ayuda titulo="Importar">
          <p>Si ya la creaste a mano, elige “Sí” y se une con la de Classroom.</p><p>Consejo: usa “‹ Anterior” si te equivocas.</p></Ayuda></p>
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
