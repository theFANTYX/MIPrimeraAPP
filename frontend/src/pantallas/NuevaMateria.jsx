// Crear materia paso a paso: solo el nombre es obligatorio
import { confirmar } from "../dialogos";
import { useState } from "react";
import { COLORES } from "../componentes/MenuMateria";
import Barra from "../componentes/Barra";
import { escala } from "../util";

export default function NuevaMateria({ semestre, hacer, api, volver }) {
  const [paso, setPaso] = useState(0);
  const [d, setD] = useState({ nombre: "", color: null, cats: [], meta: "" });
  const [cat, setCat] = useState({ nombre: "", porcentaje: "" });
  const suma = d.cats.reduce((a, c) => a + c.porcentaje, 0);
  const crear = () => hacer(async () => {
    const m = await api("/materias", { nombre: d.nombre, semestre_id: semestre });
    await api(`/materias/${m.id}`, { nombre: d.nombre, color: d.color, meta: d.meta === "" ? null : d.meta * 10 / escala }, "PUT");
    for (const c of d.cats) await api(`/materias/${m.id}/categorias`, c);
    volver();
  }, "Materia creada");
  const agregar = (e) => {
    e.preventDefault();
    const porcentaje = Number(cat.porcentaje);
    if (!cat.nombre.trim() || suma + porcentaje > 100) return;
    setD({ ...d, cats: [...d.cats, { nombre: cat.nombre, porcentaje }] });
    setCat({ nombre: "", porcentaje: "" });
  };
  return (
    <article>
      <button className="suave" onClick={async () => (paso ? setPaso(paso - 1) : (!d.nombre.trim() || (await confirmar("¿Salir sin crear la materia?"))) && volver())}>‹ Atrás</button>
      <section>
        <small>Paso {paso + 1} de 4</small>
        <p className="pista">Solo el nombre es obligatorio; lo demás puedes cambiarlo después.</p>
        {paso === 0 && <><h2>¿Cómo se llama la materia?</h2><input autoFocus value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} /></>}
        {paso === 1 && <><h2>Elige un color</h2><div className="colores">{COLORES.map((c) => <button key={c} aria-label={`Color ${c}`} aria-pressed={d.color === c} className={d.color === c ? "elegido" : ""} style={{ background: c }} onClick={() => setD({ ...d, color: c })} />)}</div></>}
        {paso === 2 && <><h2>Categorías</h2>
          {d.cats.map((c, i) => <p key={i}>{c.nombre}{c.porcentaje > 0 && `: ${c.porcentaje}%`} <button className="suave" onClick={() => setD({ ...d, cats: d.cats.filter((_, j) => j !== i) })}>Quitar</button></p>)}
          <form onSubmit={agregar}>
            <input placeholder="Exámenes, tareas…" value={cat.nombre} onChange={(e) => setCat({ ...cat, nombre: e.target.value })} />
            <Barra key={d.cats.length} max={100 - suma} label="Porcentaje (opcional)" onChange={(x) => setCat((c) => ({ ...c, porcentaje: x ?? "" }))} />
            <button>Añadir</button>
          </form><p>Te queda {100 - suma}%.</p></>}
        {paso === 3 && <><h2>Ponte una primera meta de promedio</h2><p className="pista">Puedes cambiar la meta en cualquier momento.</p><Barra value={d.meta === "" ? null : d.meta} max={escala} step={escala === 10 ? 0.1 : 1} label={`Meta (de ${escala})`} onChange={(x) => setD((a) => ({ ...a, meta: x ?? "" }))} /></>}
        <p>
          {paso < 3 ? <button disabled={!d.nombre.trim()} onClick={() => setPaso(paso + 1)}>{paso ? "Siguiente u omitir" : "Siguiente"}</button>
            : <button onClick={crear}>Crear materia</button>}
        </p>
      </section>
    </article>
  );
}
