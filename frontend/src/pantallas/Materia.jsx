import { useState } from "react";
import Cats from "../componentes/OpcionesCategoria";
import Form from "../componentes/Form";
import { api } from "../api";
import { num } from "../util";

// Fecha local AAAA-MM-DD para la casilla de fecha
const dia = (f) => !f ? "" : f.includes("T") ? new Date(f).toLocaleDateString("en-CA") : f;

// Una materia: promedios, categorías y tareas
export default function Materia({ m, hacer, semestres }) {
  const [paso, setPaso] = useState(null); // null, "faltan" o "resultado"
  const [faltan, setFaltan] = useState([]);
  const [meta, setMeta] = useState("");
  // Qué promedio necesitas en lo pendiente para llegar a tu meta
  const necesario = () => {
    if (p.maximo === null) return "Aún no hay actividades que cuenten.";
    const x = Number(meta);
    if (x <= p.minimo) return "Ya la tienes asegurada con las actividades registradas.";
    if (x > p.maximo) return `No alcanza: lo máximo posible es ${p.maximo}.`;
    return `Necesitas promediar ${(100 * (x - p.minimo) / (p.maximo - p.minimo)).toFixed(1)} en lo pendiente.`;
  };
  const editarCategoria = (c, cambios) => hacer(() => api(`/categorias/${c.id}`, { nombre: c.nombre, porcentaje: c.porcentaje, ...cambios }, "PUT"));
  const calcular = () => {
    const f = m.tareas.filter((t) => (t.calificacion === null && t.esperada === null) || (m.categorias.length > 0 && t.categoria_id === null));
    setFaltan(f.map((t) => t.id));
    setPaso(f.length ? "faltan" : "resultado");
  };
  const p = m.promedios;
  const cambiar = (t, cambios) => hacer(() => api(`/tareas/${t.id}`, cambios, "PATCH"));
  const borrar = (ruta, nombre) => confirm(`¿Borrar ${nombre}?`) && hacer(() => api(ruta, null, "DELETE"));
  const nota = (t, campo) => (
    <input key={`${campo}${t[campo]}`} type="number" min="0" step="any" style={{ width: 70 }}
      defaultValue={t[campo] ?? ""} placeholder={campo === "esperada" ? "creo" : "real"}
      onBlur={(e) => num(e.target.value) !== t[campo] && cambiar(t, { [campo]: num(e.target.value) })} />
  );
  return (
    <details>
      <summary><b>{m.nombre}</b>: {p.real ?? "-"}</summary>
      <p>Real {p.real ?? "-"} · Máximo {p.maximo ?? "-"} · Asegurado {p.asegurado ?? "-"}</p>
      {p.tareas_que_no_cuentan > 0 && <p>{p.tareas_que_no_cuentan} tareas sin categoría no cuentan (ya usas 100%).</p>}
      <label>Cálculo: <select value={m.modo} onChange={(e) => hacer(() => api(`/materias/${m.id}`, { nombre: m.nombre, modo: e.target.value }, "PUT"))}>
        <option value="puntos">por puntos</option><option value="igual">todas valen igual</option>
      </select></label>
      <p><button onClick={calcular}>Calcular promedio esperado</button></p>
      {paso === "faltan" && <section>
        <p>A estas actividades les falta calificación esperada o categoría. Complétalas aquí; la que dejes sin calificación vale 0.</p>
        {m.tareas.filter((t) => faltan.includes(t.id)).map((t) => <div key={t.id}>{t.titulo}{" "}
          {t.calificacion === null && <>{nota(t, "esperada")} de {t.puntos_max}{" "}</>}
          {m.categorias.length > 0 && <select value={t.categoria_id ?? ""} onChange={(e) => cambiar(t, { categoria_id: num(e.target.value) })}><Cats cats={m.categorias} /></select>}
        </div>)}
        <button onClick={() => setPaso("resultado")}>Calcular así</button>
      </section>}
      {paso === "resultado" && <p><b>Promedio esperado: {p.esperado ?? "sin actividades que cuenten"}</b></p>}
      <p><label>Quiero sacar <input type="number" min="0" max="100" style={{ width: 70 }} value={meta} onChange={(e) => setMeta(e.target.value)} /></label> {meta !== "" && necesario()}</p>
      <label>Semestre: <select value={m.semestre_id ?? ""} onChange={(e) => hacer(() => api(`/materias/${m.id}`, { nombre: m.nombre, modo: m.modo, semestre_id: Number(e.target.value) }, "PUT"))}>
        {semestres.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select></label>
      <h4>Categorías</h4>
      {m.categorias.map((c) => <div key={`${c.id}-${c.nombre}-${c.porcentaje}`}>
        <input defaultValue={c.nombre} onBlur={(e) => e.target.value !== c.nombre && editarCategoria(c, { nombre: e.target.value })} />
        <input type="number" min="0" max="100" step="any" style={{ width: 70 }} defaultValue={c.porcentaje} onBlur={(e) => Number(e.target.value) !== c.porcentaje && editarCategoria(c, { porcentaje: Number(e.target.value) })} />%{" "}
        <button onClick={() => borrar(`/categorias/${c.id}`, c.nombre)}>x</button>
      </div>)}
      <Form boton="Agregar" onSend={(d) => hacer(() => api(`/materias/${m.id}/categorias`, { nombre: d.nombre, porcentaje: Number(d.porcentaje) }))}>
        <input name="nombre" placeholder="Categoría" required /> <input name="porcentaje" type="number" min="0" max="100" step="any" placeholder="%" required style={{ width: 60 }} />
      </Form>
      <h4>Tareas (real / lo que creo sacar / de cuánto)</h4>
      {m.tareas.map((t) => <div key={t.id} style={{ marginBottom: 6 }}>
        {t.titulo}{t.tarde && " (tarde)"}{" "}
        <label><input type="checkbox" checked={!!t.entregada} onChange={(e) => cambiar(t, { entregada: e.target.checked })} />entregada</label>{" "}
        <input type="date" key={t.fecha} defaultValue={dia(t.fecha)} onBlur={(e) => e.target.value !== dia(t.fecha) && cambiar(t, { fecha: e.target.value || null })} />{" "}
        {t.enlace ? <a href={t.enlace} target="_blank" rel="noreferrer">Abrir </a> : null}{nota(t, "calificacion")} {nota(t, "esperada")} / {t.puntos_max}{" "}
        <select value={t.categoria_id ?? ""} onChange={(e) => cambiar(t, { categoria_id: num(e.target.value) })}><Cats cats={m.categorias} /></select>{" "}
        <button onClick={() => borrar(`/tareas/${t.id}`, t.titulo)}>x</button>
      </div>)}
      <Form boton="Agregar" onSend={(d) => hacer(() => api(`/materias/${m.id}/tareas`, { titulo: d.titulo, puntos_max: Number(d.max), categoria_id: num(d.cat), fecha: d.fecha || null, enlace: d.enlace || null }))}>
        <input name="titulo" placeholder="Tarea" required /> <input name="max" type="number" min="0" step="any" defaultValue="100" required style={{ width: 70 }} /> <input name="fecha" type="date" /> <input name="enlace" type="url" placeholder="Enlace (opcional)" /> <select name="cat"><Cats cats={m.categorias} /></select>
      </Form>
      <p><button onClick={() => borrar(`/materias/${m.id}`, m.nombre)}>Borrar materia</button></p>
    </details>
  );
}
