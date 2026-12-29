// Una materia: actividades agrupadas por categoría, detalle y ajustes
import { useState } from "react";
import MenuMateria from "../componentes/MenuMateria";
import Agenda from "./Agenda";
import Cats from "../componentes/OpcionesCategoria";
import Form from "../componentes/Form";
import { api } from "../api";
import { color, corta, dia, num } from "../util";

// Menú de tres puntitos
const Menu = ({ children }) => <details className="menu"><summary aria-label="Más opciones">⋮</summary><div>{children}</div></details>;

export default function Materia({ m, hacer, semestres, volver }) {
  const [abierta, setAbierta] = useState(null); // actividad con el detalle visible
  const [meta, setMeta] = useState("");
  const [panel, setPanel] = useState(null); // "nueva", "promedios" o "ajustes"
  const boton = (k, texto) => <button className={panel === k ? "" : "suave"} aria-expanded={panel === k} onClick={() => setPanel(panel === k ? null : k)}>{texto}</button>;
  const [esperado, setEsperado] = useState(false);
  const p = m.promedios;
  const cambiar = (t, c) => hacer(() => api(`/tareas/${t.id}`, c, "PATCH"));
  const borrar = (ruta, nombre, despues) => confirm(`¿Borrar ${nombre}?`) && hacer(async () => { await api(ruta, null, "DELETE"); despues?.(); });
  const editarMateria = (c) => hacer(() => api(`/materias/${m.id}`, { nombre: m.nombre, modo: m.modo, ...c }, "PUT"));
  const editarCat = (c, x) => hacer(() => api(`/categorias/${c.id}`, { nombre: c.nombre, porcentaje: c.porcentaje, ...x }, "PUT"));
  // Casilla que guarda al salir
  const campo = (t, k, tipo, fijo) => {
    const v = k === "fecha" ? dia(t[k]) : t[k] ?? "";
    return <input key={`${k}${v}`} type={tipo} defaultValue={v} disabled={fijo} min="0" step="any"
      onBlur={(e) => e.target.value !== String(v) && cambiar(t, { [k]: tipo === "number" && k !== "puntos_max" ? num(e.target.value) : k === "puntos_max" ? Number(e.target.value) : e.target.value || null })} />;
  };
  const necesario = () => {
    if (p.maximo === null) return "Aún no hay actividades que cuenten.";
    if (Number(meta) <= p.minimo) return "Ya la tienes asegurada.";
    if (Number(meta) > p.maximo) return `No alcanza: lo máximo es ${p.maximo}.`;
    return `Necesitas promediar ${(100 * (meta - p.minimo) / (p.maximo - p.minimo)).toFixed(1)} en lo pendiente.`;
  };
  // Categorías en orden, "Sin categoría" hasta abajo
  const grupos = [...m.categorias, { id: null, nombre: "Sin categoría" }];
  const faltan = m.tareas.filter((t) => t.calificacion === null && t.esperada === null);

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
        <label>Categoría <select value={t.categoria_id ?? ""} onChange={(e) => cambiar(t, { categoria_id: num(e.target.value) })}><Cats cats={m.categorias} /></select></label>
      </div>
    </article>
  );

  return (
    <article>
      <button className="suave" onClick={volver}>‹ Materias</button>
      <header className="banner" style={{ background: color(m) }}>
        <MenuMateria m={m} semestres={semestres} hacer={hacer} despues={volver} />
        <h2>{m.nombre}</h2><p>Calificación: {p.real ?? "sin calificar"}</p>
      </header>

      <div className="acciones">
        {boton("nueva", "+ Actividad")}
        {boton("categoria", "+ Categoría")}
        <Agenda materias={[m]} hacer={hacer} api={api} />
        {boton("promedios", "Promedios y meta")}
        {boton("ajustes", "Ajustes")}
      </div>
      {panel === "nueva" && <div className="panel">
      <Form boton="Agregar actividad" onSend={(d) => hacer(() => api(`/materias/${m.id}/tareas`, { titulo: d.titulo, puntos_max: Number(d.max), categoria_id: num(d.cat), fecha: d.fecha || null }))}>
        <input name="titulo" placeholder="Nueva actividad" required /> <input name="max" type="number" min="0" step="any" defaultValue="100" required aria-label="Puntos" /> <input name="fecha" type="date" /> <select name="cat"><Cats cats={m.categorias} /></select>
      </Form>
      </div>}
      {panel === "categoria" && <div className="panel">
        <Form boton="Agregar categoría" onSend={(d) => hacer(() => api(`/materias/${m.id}/categorias`, { nombre: d.nombre, porcentaje: Number(d.porcentaje) }))}>
          <input name="nombre" placeholder="Categoría" required /> <input name="porcentaje" type="number" min="0" max="100" step="any" placeholder="%" required />
        </Form>
      </div>}
      {panel === "promedios" && <div className="panel">
        <p>Máximo posible: {p.maximo ?? "-"}. Asegurado: {p.asegurado ?? "-"}.</p>
        <button onClick={() => setEsperado(true)}>Calcular promedio esperado</button>
        {esperado && <>
          {faltan.map((t) => <label key={t.id}>{t.titulo} (de {t.puntos_max}) {campo(t, "esperada", "number")}</label>)}
          <p><b>Esperado: {p.esperado ?? "-"}</b>{faltan.length > 0 && " (lo que dejes vacío vale 0)"}</p>
        </>}
        <label>Quiero sacar <input type="number" min="0" max="100" value={meta} onChange={(e) => setMeta(e.target.value)} /></label>
        {meta !== "" && <p>{necesario()}</p>}
      </div>}

      {panel === "ajustes" && <div className="panel">
        {m.categorias.map((c) => <div className="fila" key={`${c.id}${c.nombre}${c.porcentaje}`}>
          <input defaultValue={c.nombre} onBlur={(e) => e.target.value !== c.nombre && editarCat(c, { nombre: e.target.value })} />
          <input type="number" min="0" max="100" defaultValue={c.porcentaje} onBlur={(e) => Number(e.target.value) !== c.porcentaje && editarCat(c, { porcentaje: Number(e.target.value) })} />
          <Menu><button onClick={() => borrar(`/categorias/${c.id}`, c.nombre)}>Borrar categoría</button></Menu>
        </div>)}
        <label>Cálculo <select value={m.modo} onChange={(e) => editarMateria({ modo: e.target.value })}><option value="puntos">por puntos</option><option value="igual">todas valen igual</option></select></label>
      </div>}
      {grupos.map((c) => {
        const tareas = m.tareas.filter((t) => t.categoria_id === c.id);
        if (c.id === null && !tareas.length) return null;
        return <section key={c.id ?? "sin"}>
          <h3>{c.nombre} {c.porcentaje !== undefined && <small>{c.porcentaje}%</small>}</h3>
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
