// Menú ⋮ de una materia: color, nombre, semestre y borrar
import Icono from "./Icono";
import { confirmar, pedirTexto } from "../dialogos";
import { api } from "../api";
import { activa } from "../util";

export const COLORES = ["#1f5c99", "#9e2b3c", "#2e7d5b", "#7a4fa3", "#b5651d", "#00798c", "#c2417a", "#4a5568"];

export default function MenuMateria({ m, semestres, hacer, despues }) {
  const editar = (c) => hacer(() => api(`/materias/${m.id}`, { nombre: m.nombre, modo: m.modo, ...c }, "PUT"));
  return (
    <details className="menu" name="menu">
      <summary aria-label={`Opciones de ${m.nombre}`}><Icono n="puntos" /></summary>
      <div>
        <span>Color</span>
        <span className="colores">{COLORES.map((c) => <button key={c} aria-label={`Color ${c}`} style={{ background: c }} onClick={(e) => { e.currentTarget.closest("details").open = false; editar({ color: c }); }} />)}</span>
        {!m.classroom_id && <button className="suave" onClick={async () => { const n = await pedirTexto("Nuevo nombre", m.nombre); if (n?.trim()) editar({ nombre: n }); }}>Cambiar nombre</button>}
        <label>Semestre <select value={m.semestre_id ?? ""} onChange={async (e) => { const s = semestres.find((x) => x.id === Number(e.target.value)); if ((await confirmar(`¿Seguro que quieres mover ${m.nombre} a ${s.nombre}?`))) editar({ semestre_id: s.id }); }}>{semestres.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</select></label>
        <label>Cálculo <select value={m.modo} onChange={(e) => editar({ modo: e.target.value })}><option value="puntos">por puntos</option><option value="igual">todas valen igual</option></select></label>
        {activa("tope") && <label>Máximo <select value={m.tope || 100} onChange={(e) => editar({ tope: Number(e.target.value) })}>{[...new Set([100, 105, 110, 115, 120, 130, 150, m.tope || 100])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n}%</option>)}</select></label>}
        <button className="suave" onClick={async () => (await confirmar(`¿Borrar ${m.nombre}?`)) && hacer(async () => { await api(`/materias/${m.id}`, null, "DELETE"); despues?.(); })}>Borrar materia</button>
      </div>
    </details>
  );
}
