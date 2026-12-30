// Una materia: actividades agrupadas por categoría, detalle y ajustes
import { useState } from "react";
import MenuMateria from "../componentes/MenuMateria";
import Pendientes, { BotonPendientes } from "./Agenda";
import Categoria from "./Categoria";
import Resultado, { Barras, diez } from "./Resultado";
import Llenar, { BotonCalificar, Botones } from "../componentes/Esperado";
import Cats from "../componentes/OpcionesCategoria";
import Form from "../componentes/Form";
import { api } from "../api";
import { color, corta, dia, num } from "../util";

// Menú de tres puntitos
const Menu = ({ children }) => <details className="menu"><summary aria-label="Más opciones">⋮</summary><div>{children}</div></details>;

export default function Materia({ m, hacer, semestres, volver, inicial = null }) {
  const [abierta, setAbierta] = useState(inicial); // actividad con el detalle visible
  const [meta, setMeta] = useState(m.meta ?? "");
  const [ver, setVer] = useState(null); // "promedio" o el id de una categoría
  const [panel, setPanel] = useState(null); // "nueva", "categoria" o "meta"
  const boton = (k, texto) => <button className="suave" onClick={() => setPanel(k)}>{texto}</button>;
  const [llenar, setLlenar] = useState(null); // pantalla para esperadas o calificaciones
  const [pend, setPend] = useState(false);
  const p = m.promedios;
  const cambiar = (t, c) => hacer(() => api(`/tareas/${t.id}`, c, "PATCH"));
  const borrar = (ruta, nombre, despues) => confirm(`¿Borrar ${nombre}?`) && hacer(async () => { await api(ruta, null, "DELETE"); despues?.(); });
  const editarMateria = (c) => hacer(() => api(`/materias/${m.id}`, { nombre: m.nombre, modo: m.modo, ...c }, "PUT"));
  // Casilla que guarda al salir
  const campo = (t, k, tipo, fijo) => {
    const v = k === "fecha" ? dia(t[k]) : t[k] ?? "";
    return <input key={`${k}${v}`} type={tipo} defaultValue={v} disabled={fijo} min="0" step="any"
      onBlur={(e) => e.target.value !== String(v) && cambiar(t, { [k]: tipo === "number" && k !== "puntos_max" ? num(e.target.value) : k === "puntos_max" ? Number(e.target.value) : e.target.value || null })} />;
  };
  // Categorías en orden, "Sin categoría" hasta abajo
  const grupos = [...m.categorias, { id: null, nombre: "Sin categoría" }];

  const t = m.tareas.find((x) => x.id === abierta);
  if (t) return (
    <article>
      <button className="suave" onClick={() => setAbierta(null)}>‹ {m.nombre}</button>
      <header className="banner" style={{ background: color(m) }}><h2>{t.titulo}</h2><p>{t.calificacion ?? "–"} / {t.puntos_max}, {corta(t.fecha)}</p></header>
      <div className="panel detalle">
              <label>Nombre {campo(t, "titulo", "text", !!t.externo_id)}</label>
              <label>Calificación {campo(t, "calificacion", "number")}</label>
              <label>Creo que sacaré {campo(t, "esperada", "number")}</label>
              <label>Puntos {campo(t, "puntos_max", "number", !!t.externo_id)}</label>
              <label>Fecha {campo(t, "fecha", "date")}</label>
              <label><input type="checkbox" checked={!!t.entregada} onChange={(e) => cambiar(t, { entregada: e.target.checked })} /> Entregada{t.tarde ? " (tarde)" : ""}</label>
              {t.enlace && <a href={t.enlace} target="_blank" rel="noreferrer">Abrir actividad</a>}
        <label><input type="checkbox" checked={!!t.ignorada} onChange={(e) => cambiar(t, { ignorada: e.target.checked })} /> Ignorar pendiente</label>
        <label>Categoría <select value={t.categoria_id ?? ""} onChange={(e) => cambiar(t, { categoria_id: num(e.target.value) })}><Cats cats={m.categorias} /></select></label>
      </div>
    </article>
  );

  if (panel) {
    const listo = async (accion) => { const ok = await accion; if (ok) setPanel(null); return ok; };
    return (
      <article className="pantalla">
        <button className="suave" onClick={() => setPanel(null)}>‹ {m.nombre}</button>
        <section>
          {panel === "nueva" && <>
            <h3>Nueva actividad</h3>
            <Form boton="Agregar actividad" onSend={(d) => listo(hacer(() => api(`/materias/${m.id}/tareas`, { titulo: d.titulo, puntos_max: Number(d.max), categoria_id: num(d.cat), fecha: d.fecha || null })))}>
              <label>Nombre <input name="titulo" required autoFocus /></label>
              <label>Puntos <input name="max" type="number" min="0" step="any" defaultValue="100" required /></label>
              <label>Fecha <input name="fecha" type="date" /></label>
              <label>Categoría <select name="cat"><Cats cats={m.categorias} /></select></label>
            </Form>
          </>}
          {panel === "categoria" && <>
            <h3>Nueva categoría</h3>
            <Form boton="Agregar categoría" onSend={(d) => listo(hacer(() => api(`/materias/${m.id}/categorias`, { nombre: d.nombre, porcentaje: Number(d.porcentaje) })))}>
              <label>Nombre <input name="nombre" required autoFocus /></label>
              <label>Porcentaje <input name="porcentaje" type="number" min="0" max="100" step="any" placeholder="% (opcional)" /></label>
            </Form>
          </>}
          {panel === "meta" && <>
            <h3>{m.meta == null ? "Ponte una primera meta de promedio" : "Tu meta de promedio"}</h3>
            <p className="pista">Puedes cambiar la meta en cualquier momento.</p>
            <input type="number" min="0" max="10" step="0.1" value={meta} aria-label="Meta" onChange={(e) => setMeta(e.target.value)} />
            <button onClick={() => listo(editarMateria({ meta: num(String(meta)) }))}>Guardar meta</button>
          </>}
        </section>
      </article>
    );
  }
  if (pend) return <Pendientes materias={[m]} hacer={hacer} volver={() => setPend(false)} />;
  if (llenar) return <Llenar materias={[m]} hacer={hacer} {...llenar} volver={() => setLlenar(null)} />;

  if (ver === "promedio") {
    // Cuánto le quita cada actividad calificada al promedio
    const grupo = (t) => (m.categorias.find((c) => c.id === t.categoria_id && c.porcentaje > 0) ?? { id: null, porcentaje: 100 - m.categorias.reduce((a, c) => a + c.porcentaje, 0) });
    const con = m.tareas.filter((x) => x.calificacion !== null && x.puntos_max > 0 && grupo(x).porcentaje > 0);
    const usado = [...new Map(con.map((x) => [grupo(x).id, grupo(x).porcentaje])).values()].reduce((a, b) => a + b, 0);
    const bajan = con.map((x) => {
      const pares = con.filter((y) => grupo(y).id === grupo(x).id);
      const parte = m.modo === "igual" ? 1 / pares.length : x.puntos_max / pares.reduce((a, y) => a + y.puntos_max, 0);
      return { x, pierde: (grupo(x).porcentaje * parte * (1 - x.calificacion / x.puntos_max)) / usado * 10 };
    }).filter((f) => f.pierde > 0.01).sort((a, b) => b.pierde - a.pierde).slice(0, 5);
    return (
      <Resultado titulo={m.nombre} real={diez(p.real)} esperado={diez(p.esperado)} maximo={diez(p.maximo)} meta={m.meta} volver={() => setVer(null)}>
        <Barras titulo="Las actividades que más te bajan" filas={bajan.map(({ x, pierde }) => ({ id: x.id, nombre: x.titulo, texto: `−${pierde.toFixed(1)}`, nota: x.calificacion / x.puntos_max * 10, ancho: pierde / bajan[0].pierde * 100 }))} />
        <Botones materias={[m]} abrir={setLlenar} />
      </Resultado>
    );
  }
  const editada = m.categorias.find((c) => c.id === ver);
  if (editada) return <Categoria m={m} c={editada} hacer={hacer} api={api} volver={() => setVer(null)} />;

  return (
    <article>
      <button className="suave" onClick={volver}>‹ Materias</button>
      <header className="banner" style={{ background: color(m) }}>
        <MenuMateria m={m} semestres={semestres} hacer={hacer} despues={volver} />
        <h2>{m.nombre}</h2><p>Promedio: {diez(p.real) ?? "sin calificar"}</p>
      </header>

      <div className="acciones">
        {boton("nueva", "+ Actividad")}
        {boton("categoria", "+ Categoría")}
        <BotonPendientes materias={[m]} abrir={() => setPend(true)} />
        {boton("meta", m.meta != null ? `Meta: ${m.meta}` : "Meta")}
        <div className="final">
          <BotonCalificar materias={[m]} abrir={() => setLlenar({ campo: "calificacion" })} />
          <button onClick={() => setVer("promedio")}>Calcular promedio</button>
        </div>
      </div>
      {grupos.map((c) => {
        const tareas = m.tareas.filter((t) => t.categoria_id === c.id);
        if (c.id === null && !tareas.length) return null;
        return <section key={c.id ?? "sin"}>
          <div className="encabezado"><h3>{c.nombre} {c.porcentaje > 0 && <small>{c.porcentaje}%</small>}</h3>
            {c.id !== null && <Menu><button onClick={() => setVer(c.id)}>Editar categoría</button><button className="suave" onClick={() => borrar(`/categorias/${c.id}`, c.nombre)}>Borrar categoría</button></Menu>}</div>
          {!tareas.length && <p>Sin actividades.</p>}
          {tareas.map((t) => <div key={t.id} className="actividad">
            <div className="fila">
              <button className="renglon" onClick={() => setAbierta(t.id)}>
                <span>{t.titulo}</span><span>{t.calificacion ?? "–"} / {t.puntos_max}</span><small>{corta(t.fecha)}</small>
              </button>
              <Menu>
                <label>Mover a <select value={t.categoria_id ?? ""} onChange={(e) => cambiar(t, { categoria_id: num(e.target.value) })}><Cats cats={m.categorias} /></select></label>
                <button onClick={() => borrar(`/tareas/${t.id}`, t.titulo)}>Borrar</button>
              </Menu>
            </div>
          </div>)}
        </section>;
      })}

    </article>
  );
}
