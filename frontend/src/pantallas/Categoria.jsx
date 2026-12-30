// Editar una categoría viendo cómo se reparte el 100% en una gráfica de pastel
import { confirmar } from "../dialogos";
import Ayuda from "../componentes/Ayuda";
import { useState } from "react";
import { activa } from "../util";
import Asignar from "../componentes/Asignar";
import Barra from "../componentes/Barra";

const TONOS = ["#1f5c99", "#e0892b", "#2e7d5b", "#7a4fa3", "#c2417a", "#00798c"];

export default function Categoria({ m, c, hacer, api, volver }) {
  const [nombre, setNombre] = useState(c.nombre);
  const [pct, setPct] = useState(c.porcentaje);
  const partes = m.categorias.filter((x) => x.padre_id === c.padre_id).map((x) => (x.id === c.id ? { ...x, nombre, porcentaje: Number(pct) || 0 } : x));
  const [reglas, setReglas] = useState({ quitar: c.quitar, mejores: c.mejores, minimo: c.minimo, tiempo: c.tiempo, opcional: !!c.opcional });
  const regla = (k, texto) => <label>{texto} <input type="number" min="0" value={reglas[k] ?? ""} onChange={(e) => setReglas({ ...reglas, [k]: e.target.value === "" ? null : Number(e.target.value) })} /></label>;
  const [asignar, setAsignar] = useState(false);
  const resto = Math.max(0, 100 - partes.reduce((a, x) => a + x.porcentaje, 0));
  const sueltas = m.tareas.filter((t) => !partes.some((x) => x.id === t.categoria_id && x.porcentaje > 0)).length;
  const todas = [...partes, { id: 0, nombre: sueltas ? `Sin categoría (${sueltas} actividades)` : "Sin asignar", porcentaje: resto }];
  let ini = 0;
  const pastel = todas.map((x, i) => `${x.id ? TONOS[i % TONOS.length] : "#cbd5e1"} ${ini}% ${(ini += x.porcentaje)}%`).join(", ");
  if (asignar) return <Asignar m={m} c={c} hacer={hacer} volver={() => setAsignar(false)} />;
  return (
    <article>
      <button className="suave" onClick={async () => ((nombre === c.nombre && Number(pct) === c.porcentaje) || (await confirmar("¿Salir sin guardar los cambios?"))) && volver()}>‹ {m.nombre}</button>
      <section>
        <div className="pastel" role="img" aria-label="Reparto de porcentajes" style={{ background: `conic-gradient(${pastel})` }} />
        {todas.map((x, i) => <p key={x.id} className="leyenda"><i style={{ background: x.id ? TONOS[i % TONOS.length] : "#cbd5e1" }} />{x.nombre}: {x.porcentaje}%</p>)}
        {sueltas > 0 && resto === 0 && <p>Las actividades sin categoría no cuentan: baja algún porcentaje para darles peso.</p>}
        <label>Nombre <input value={nombre} onChange={(e) => setNombre(e.target.value)} /></label>
        <Barra value={c.porcentaje} max={c.padre_id ? 100 : m.tope || 100} label="Porcentaje" onChange={setPct} />
        {activa("seleccion") && <>{regla("quitar", "Quitar las N peores")}{regla("mejores", "Contar solo las N mejores")}</>}
        {activa("tiempo") && <label>Peso por fecha <select value={reglas.tiempo ?? ""} onChange={(e) => setReglas({ ...reglas, tiempo: e.target.value || null })}><option value="">Todas igual</option><option value="recientes">Las recientes pesan más</option><option value="antiguas">Las antiguas pesan más</option></select></label>}
        {activa("opcionales") && <label><input type="checkbox" checked={reglas.opcional} onChange={(e) => setReglas({ ...reglas, opcional: e.target.checked })} /> Categoría opcional</label>}
        {activa("requisitos") && regla("minimo", "Mínimo obligatorio (%)")}
        <p className="pista">El porcentaje es opcional. <Ayuda titulo="Porcentaje">
          <p>Es cuánto vale esta categoría en tu calificación final. Sin porcentaje, sus actividades cuentan como las que no tienen categoría.</p></Ayuda></p>
        <button className="suave" onClick={() => setAsignar(true)}>Meter actividades sin categoría aquí</button>
        <button onClick={() => hacer(async () => { await api(`/categorias/${c.id}`, { nombre, porcentaje: Number(pct), ...reglas }, "PUT"); volver(); }, "Guardado")}>Guardar</button>
      </section>
    </article>
  );
}
