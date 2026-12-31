// Una materia: actividades agrupadas por categoría, detalle y ajustes
import MenuTel from "../componentes/MenuTel";
import Icono from "../componentes/Icono";
import { confirmar } from "../dialogos";
import Tutorial from "../componentes/Tutorial";
import Ayuda from "../componentes/Ayuda";
import { useState } from "react";
import MenuMateria from "../componentes/MenuMateria";
import Pendientes, { BotonPendientes } from "./Agenda";
import Categoria from "./Categoria";
import Resultado, { Barras, diez } from "./Resultado";
import Llenar, { BotonCalificar, Botones } from "../componentes/Esperado";
import Cats from "../componentes/OpcionesCategoria";
import CamposExtra, { datosExtra } from "../componentes/Extra";
import { Desglose, ReglasMateria } from "../componentes/Reglas";
import Actividad from "../componentes/Actividad";
import PuntosMax from "../componentes/PuntosMax";
import Barra from "../componentes/Barra";
import Form from "../componentes/Form";
import { api } from "../api";
import { activa, aEscala, arbol, color, corta, escala, necesito, num } from "../util";

// Menú de tres puntitos
const Menu = ({ children }) => <details className="menu"><summary aria-label="Más opciones"><Icono n="puntos" /></summary><div>{children}</div></details>;

export default function Materia({ m, hacer, semestres, volver, inicial = null }) {
  const [abierta, setAbierta] = useState(inicial); // actividad con el detalle visible
  const [meta, setMeta] = useState(aEscala(m.meta));
  const [ver, setVer] = useState(null); // "promedio" o el id de una categoría
  const [extra, setExtra] = useState(null); // {puntos, sobre} si la nueva es especial
  const [panel, setPanel] = useState(null); // "nueva", "categoria" o "meta"
  const boton = (k, texto) => <button className="suave" data-t={k} onClick={() => { setExtra(null); setPanel(k); }}>{texto}</button>;
  const [llenar, setLlenar] = useState(null); // pantalla para esperadas o calificaciones
  const [pend, setPend] = useState(false);
  const p = m.promedios;
  const cambiar = (t, c) => hacer(() => api(`/tareas/${t.id}`, c, "PATCH"));
  const borrar = async (ruta, nombre, despues) => (await confirmar(`¿Borrar ${nombre}?`)) && hacer(async () => { await api(ruta, null, "DELETE"); despues?.(); });
  const editarMateria = (c) => hacer(() => api(`/materias/${m.id}`, { nombre: m.nombre, modo: m.modo, ...c }, "PUT"));
  // Categorías en orden, "Sin categoría" hasta abajo
  const grupos = [...arbol(m.categorias), { id: null, nombre: "Sin categoría" }];

  const t = m.tareas.find((x) => x.id === abierta);
  if (t) return <Actividad key={JSON.stringify(t)} m={m} t={t} hacer={hacer} volver={() => setAbierta(null)} />;

  if (panel) {
    const listo = async (accion) => { const ok = await accion; if (ok) setPanel(null); return ok; };
    return (
      <article className="pantalla">
        <button className="suave" onClick={() => setPanel(null)}>‹ {m.nombre}</button>
        <section>
          {panel === "nueva" && <>
            <h3>Nueva actividad</h3>
            <Form boton="Agregar actividad" onSend={(d) => listo(hacer(() => api(`/materias/${m.id}/tareas`, { ...(extra && datosExtra(extra.puntos, extra.sobre)), titulo: d.titulo, puntos_max: Number(d.max), categoria_id: num(d.cat), fecha: d.fecha || null })))}>
              <label>Nombre <input name="titulo" required autoFocus /></label>
              <PuntosMax name="max" />
              <label>Fecha <input name="fecha" type="date" /></label>
              <label>Categoría <select name="cat"><Cats cats={m.categorias} /></select></label>
              <button type="button" className="suave" hidden={!activa("extra")} aria-pressed={!!extra} onClick={() => setExtra(extra ? null : { puntos: 1, sobre: "materia" })}>{extra ? "Quitar actividad especial" : "Actividad especial"}</button>
              {extra && <CamposExtra m={m} puntos={extra.puntos} sobre={extra.sobre} onChange={(puntos, sobre) => setExtra({ puntos, sobre })} />}
            </Form>
          </>}
          {panel === "categoria" && <>
            <h3>Nueva categoría</h3>
            <Form boton="Agregar categoría" onSend={(d) => listo(hacer(() => api(`/materias/${m.id}/categorias`, { nombre: d.nombre, porcentaje: Number(d.porcentaje), padre_id: num(d.padre) })))}>
              <label hidden={!activa("subcategorias")}>Dentro de <select name="padre"><option value="">Ninguna (categoría principal)</option>{arbol(m.categorias).map((c) => <option key={c.id} value={c.id}>{c.etiqueta}</option>)}</select></label>
              <label>Nombre <input name="nombre" required autoFocus /></label>
              <Barra name="porcentaje" max={m.tope || 100} label="Porcentaje (opcional)" />
            </Form>
          </>}
          {panel === "meta" && <>
            <h3>{m.meta == null ? "Ponte una primera meta de promedio" : "Tu meta de promedio"}</h3>
            <p className="pista">Puedes cambiar la meta en cualquier momento. <Ayuda titulo="Tu meta">
              <p>Es el promedio que quieres lograr. Con ella te decimos cuánto necesitas en lo que falta.</p></Ayuda></p>
            <Barra value={meta} max={escala} step={escala === 10 ? 0.1 : 1} label={`Meta (de ${escala})`} onChange={setMeta} />
            {activa("limites") && <>
              <label>Redondeo <select value={m.redondeo ?? ""} onChange={(e) => editarMateria({ redondeo: num(e.target.value) })}><option value="">Sin redondeo</option><option value="0">A entero</option><option value="1">A un decimal</option></select></label>
              <label>Mínimo final (%) <input type="number" min="0" max="100" defaultValue={m.piso ?? ""} onBlur={(e) => editarMateria({ piso: num(e.target.value) })} /></label>
            </>}
            {["mejora", "recuperacion", "automin", "asistencia"].some(activa) && <details><summary>Reglas avanzadas</summary><ReglasMateria m={m} editar={editarMateria} /></details>}
            <button onClick={() => listo(editarMateria({ meta: meta === null ? null : meta * 10 / escala }))}>Guardar meta</button>
          </>}
        </section>
      </article>
    );
  }
  if (pend) return <Pendientes materias={[m]} hacer={hacer} volver={() => setPend(false)} />;
  if (llenar) return <Llenar materias={[m]} hacer={hacer} {...llenar} volver={() => setLlenar(null)} />;

  if (ver === "promedio") {
    const bajan = p.bajan.map((b) => ({ x: m.tareas.find((x) => x.id === b.id), pierde: b.pierde * escala / 100 }));
    return (
      <Resultado titulo={m.nombre} real={diez(p.real)} esperado={diez(p.esperado)} maximo={diez(p.maximo)} meta={aEscala(m.meta)} volver={() => setVer(null)}>
        <Barras titulo="Las actividades que más te bajan" filas={bajan.map(({ x, pierde }) => ({ id: x.id, nombre: x.titulo, texto: `−${pierde.toFixed(1)}`, nota: x.calificacion / x.puntos_max * 10, ancho: pierde / bajan[0].pierde * 100 }))} />
        {necesito(m) && <p className="necesito">{necesito(m)}</p>}
        <Botones materias={[m]} abrir={setLlenar} />
        <Desglose m={m} />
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
        <span className="solo-compu">{boton("categoria", "+ Categoría")}</span>
        <BotonPendientes materias={[m]} abrir={() => setPend(true)} />
        <span className="solo-compu">{boton("meta", m.meta != null ? `Meta: ${aEscala(m.meta)}` : "Meta")}</span>
        <MenuTel>
          {boton("categoria", "+ Categoría")}
          {boton("meta", m.meta != null ? `Meta: ${aEscala(m.meta)}` : "Meta")}
          <button onClick={() => setVer("promedio")}>Calcular promedio</button>
        </MenuTel>
        <div className="final">
          <BotonCalificar materias={[m]} abrir={() => setLlenar({ campo: "calificacion" })} />
          <button className="solo-compu" onClick={() => setVer("promedio")}>Calcular promedio</button>
        </div>
      </div>
      {necesito(m) && <p className="necesito">{necesito(m)}</p>}
      <Tutorial id="materia" />
      <p className="pista">Toca una actividad para calificarla o editarla. <Ayuda titulo="Categorías y promedio" ritmo="de-lado">
        <p>Las categorías son las partes de tu calificación (exámenes, tareas…) y su porcentaje es cuánto valen.</p><p>Una categoría sin calificaciones todavía no baja tu promedio.</p><p>Consejo: copia los porcentajes tal como los dio tu profesor.</p></Ayuda></p>
      {grupos.map((c) => {
        const tareas = m.tareas.filter((t) => t.categoria_id === c.id);
        if (c.id === null && !tareas.length) return null;
        return <section key={c.id ?? "sin"}>
          <div className="encabezado"><h3>{c.etiqueta ?? c.nombre} {c.porcentaje > 0 && <small>{c.porcentaje}%</small>}</h3>
            {c.id === null && <button className="suave redondo" aria-label="Crear categoría" title="Crear categoría" onClick={() => { setExtra(null); setPanel("categoria"); }}><Icono n="mas" /></button>}
            {c.id !== null && <Menu><button onClick={() => setVer(c.id)}>Editar categoría</button><button className="suave" onClick={() => borrar(`/categorias/${c.id}`, c.nombre)}>Borrar categoría</button></Menu>}</div>
          {!tareas.length && <p>Sin actividades.</p>}
          {tareas.map((t) => <div key={t.id} className="actividad">
            <div className="fila">
              <button className="renglon" onClick={() => setAbierta(t.id)}>
                <span>{t.titulo}{t.extra_puntos !== null && ` (★ +${t.extra_puntos} extra)`}</span><span>{t.calificacion ?? "–"} / {t.puntos_max}</span><small>{corta(t.fecha)}</small>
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
