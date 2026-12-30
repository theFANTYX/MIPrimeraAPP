// Una materia: actividades agrupadas por categoría, detalle y ajustes
import { useState } from "react";
import MenuMateria from "../componentes/MenuMateria";
import Pendientes, { BotonPendientes } from "./Agenda";
import Categoria from "./Categoria";
import Resultado, { Barras, diez } from "./Resultado";
import Llenar, { BotonCalificar, Botones } from "../componentes/Esperado";
import Cats from "../componentes/OpcionesCategoria";
import Barra from "../componentes/Barra";
import Form from "../componentes/Form";
import { api } from "../api";
import { aEscala, color, corta, dia, escala, necesito, num } from "../util";

// Menú de tres puntitos
const Menu = ({ children }) => <details className="menu"><summary aria-label="Más opciones">⋮</summary><div>{children}</div></details>;

export default function Materia({ m, hacer, semestres, volver, inicial = null }) {
  const [abierta, setAbierta] = useState(inicial); // actividad con el detalle visible
  const [meta, setMeta] = useState(aEscala(m.meta));
  const [ver, setVer] = useState(null); // "promedio" o el id de una categoría
  const [panel, setPanel] = useState(null); // "nueva", "categoria" o "meta"
  const boton = (k, texto) => <button className="suave" onClick={() => setPanel(k)}>{texto}</button>;
  const [llenar, setLlenar] = useState(null); // pantalla para esperadas o calificaciones
  const [pend, setPend] = useState(false);
  const p = m.promedios;
  const cambiar = (t, c) => hacer(() => api(`/tareas/${t.id}`, c, "PATCH"));
  const borrar = (ruta, nombre, despues) => confirm(`¿Borrar ${nombre}?`) && hacer(async () => { await api(ruta, null, "DELETE"); despues?.(); });
  const editarMateria = (c) => hacer(() => api(`/materias/${m.id}`, { nombre: m.nombre, modo: m.modo, ...c }, "PUT"));
  // Casilla y barra que guardan al soltar
  const campo = (t, k, tipo) => {
    const v = k === "fecha" ? dia(t[k]) : t[k] ?? "";
    return <input key={`${k}${v}`} type={tipo} defaultValue={v} disabled={k === "titulo" && !!t.externo_id} onBlur={(e) => e.target.value !== String(v) && cambiar(t, { [k]: e.target.value || null })} />;
  };
  const barra = (t, k, texto, fijo) => {
    const max = k === "puntos_max" ? Math.max(200, t.puntos_max) : t.puntos_max;
    return <Barra key={`${t.id}${k}${t[k]}`} value={t[k]} max={max} step={max <= 10 ? 0.1 : 1} label={texto} fijo={fijo}
      onCommit={(x) => cambiar(t, { [k]: k === "puntos_max" ? x ?? 0 : x })} />;
  };
  // Categorías en orden, "Sin categoría" hasta abajo
  const grupos = [...m.categorias, { id: null, nombre: "Sin categoría" }];

  const t = m.tareas.find((x) => x.id === abierta);
  if (t) return (
    <article>
      <button className="suave" onClick={() => setAbierta(null)}>‹ {m.nombre}</button>
      <header className="banner ficha" style={{ background: color(m) }}>
        <h2>{t.titulo}</h2>
        <strong>{t.calificacion ?? "–"} <small>/ {t.puntos_max}</small></strong>
        <p>{corta(t.fecha)}{t.tarde ? ", entregada tarde" : ""}</p>
      </header>
      {t.enlace && <a className="boton ver-classroom" href={t.enlace} target="_blank" rel="noreferrer">Ver en Classroom</a>}
      <div className="detalle">
        <div className="panel ancho">{!t.externo_id && <label>Nombre {campo(t, "titulo", "text")}</label>}{barra(t, "calificacion", "Calificación")}</div>
        <div className="panel"><label>Categoría <select value={t.categoria_id ?? ""} onChange={(e) => cambiar(t, { categoria_id: num(e.target.value) })}><Cats cats={m.categorias} /></select></label></div>
        <div className="panel">{barra(t, "esperada", "Creo que sacaré")}</div>
        <div className="panel">{barra(t, "puntos_max", "Puntos", !!t.externo_id)}</div>
        <div className="panel">
          <label>Fecha {campo(t, "fecha", "date")}</label>
          <label><input type="checkbox" checked={!!t.entregada} onChange={(e) => cambiar(t, { entregada: e.target.checked })} /> Entregada</label>
          <label><input type="checkbox" checked={!!t.ignorada} onChange={(e) => cambiar(t, { ignorada: e.target.checked })} /> Ignorar pendiente</label>
        </div>
      </div>
    </article>
  );

  if (ver === "promedio") {
    // Cuánto le quita cada actividad calificada al promedio
    const grupo = (t) => (m.categorias.find((c) => c.id === t.categoria_id && c.porcentaje > 0) ?? { id: null, porcentaje: 100 - m.categorias.reduce((a, c) => a + c.porcentaje, 0) });
    const con = m.tareas.filter((x) => x.calificacion !== null && x.puntos_max > 0 && grupo(x).porcentaje > 0);
    const usado = [...new Map(con.map((x) => [grupo(x).id, grupo(x).porcentaje])).values()].reduce((a, b) => a + b, 0);
    const bajan = con.map((x) => {
      const pares = con.filter((y) => grupo(y).id === grupo(x).id);
      const parte = m.modo === "igual" ? 1 / pares.length : x.puntos_max / pares.reduce((a, y) => a + y.puntos_max, 0);
      return { x, pierde: (grupo(x).porcentaje * parte * (1 - x.calificacion / x.puntos_max)) / usado * escala };
    }).filter((f) => f.pierde > 0.01).sort((a, b) => b.pierde - a.pierde).slice(0, 5);
    return (
      <Resultado titulo={m.nombre} real={diez(p.real)} esperado={diez(p.esperado)} maximo={diez(p.maximo)} meta={aEscala(m.meta)} volver={() => setVer(null)}>
        <Barras titulo="Las actividades que más te bajan" filas={bajan.map(({ x, pierde }) => ({ id: x.id, nombre: x.titulo, texto: `−${pierde.toFixed(1)}`, nota: x.calificacion / x.puntos_max * 10, ancho: pierde / bajan[0].pierde * 100 }))} />
        {necesito(m) && <p className="necesito">{necesito(m)}</p>}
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
        {boton("meta", m.meta != null ? `Meta: ${aEscala(m.meta)}` : "Meta")}
        <div className="final">
          <BotonCalificar materias={[m]} abrir={() => setLlenar({ campo: "calificacion" })} />
          <button onClick={() => setVer("promedio")}>Calcular promedio</button>
        </div>
      </div>
      {necesito(m) && <p className="necesito">{necesito(m)}</p>}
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
