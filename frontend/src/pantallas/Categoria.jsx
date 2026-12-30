// Editar una categoría viendo cómo se reparte el 100% en una gráfica de pastel
import { useState } from "react";
import Barra from "../componentes/Barra";

const TONOS = ["#1f5c99", "#e0892b", "#2e7d5b", "#7a4fa3", "#c2417a", "#00798c"];

export default function Categoria({ m, c, hacer, api, volver }) {
  const [nombre, setNombre] = useState(c.nombre);
  const [pct, setPct] = useState(c.porcentaje);
  const partes = m.categorias.filter((x) => x.padre_id === c.padre_id).map((x) => (x.id === c.id ? { ...x, nombre, porcentaje: Number(pct) || 0 } : x));
  const resto = Math.max(0, 100 - partes.reduce((a, x) => a + x.porcentaje, 0));
  const sueltas = m.tareas.filter((t) => !partes.some((x) => x.id === t.categoria_id && x.porcentaje > 0)).length;
  const todas = [...partes, { id: 0, nombre: sueltas ? `Sin categoría (${sueltas} actividades)` : "Sin asignar", porcentaje: resto }];
  let ini = 0;
  const pastel = todas.map((x, i) => `${x.id ? TONOS[i % TONOS.length] : "#cbd5e1"} ${ini}% ${(ini += x.porcentaje)}%`).join(", ");
  return (
    <article>
      <button className="suave" onClick={volver}>‹ {m.nombre}</button>
      <section>
        <div className="pastel" role="img" aria-label="Reparto de porcentajes" style={{ background: `conic-gradient(${pastel})` }} />
        {todas.map((x, i) => <p key={x.id} className="leyenda"><i style={{ background: x.id ? TONOS[i % TONOS.length] : "#cbd5e1" }} />{x.nombre}: {x.porcentaje}%</p>)}
        {sueltas > 0 && resto === 0 && <p>Las actividades sin categoría no cuentan: baja algún porcentaje para darles peso.</p>}
        <label>Nombre <input value={nombre} onChange={(e) => setNombre(e.target.value)} /></label>
        <Barra value={c.porcentaje} max={c.padre_id ? 100 : m.tope || 100} label="Porcentaje" onChange={setPct} />
        <button onClick={() => hacer(async () => { await api(`/categorias/${c.id}`, { nombre, porcentaje: Number(pct) }, "PUT"); volver(); }, "Guardado")}>Guardar</button>
      </section>
    </article>
  );
}
