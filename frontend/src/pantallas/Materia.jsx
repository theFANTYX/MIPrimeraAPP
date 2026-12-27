import Cats from "../componentes/OpcionesCategoria";
import Form from "../componentes/Form";
import { api } from "../api";
import { num } from "../util";

// Una materia: promedios, categorías y tareas
export default function Materia({ m, hacer }) {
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
      <p>Real {p.real ?? "-"} · Esperado {p.esperado ?? "-"} · Máximo {p.maximo ?? "-"} · Asegurado {p.asegurado ?? "-"}</p>
      {p.tareas_que_no_cuentan > 0 && <p>{p.tareas_que_no_cuentan} tareas sin categoría no cuentan (ya usas 100%).</p>}
      <label>Cálculo: <select value={m.modo} onChange={(e) => hacer(() => api(`/materias/${m.id}`, { nombre: m.nombre, modo: e.target.value }, "PUT"))}>
        <option value="puntos">por puntos</option><option value="igual">todas valen igual</option>
      </select></label>
      <h4>Categorías</h4>
      {m.categorias.map((c) => <div key={c.id}>{c.nombre}: {c.porcentaje}% <button onClick={() => borrar(`/categorias/${c.id}`, c.nombre)}>x</button></div>)}
      <Form boton="Agregar" onSend={(d) => hacer(() => api(`/materias/${m.id}/categorias`, { nombre: d.nombre, porcentaje: Number(d.porcentaje) }))}>
        <input name="nombre" placeholder="Categoría" required /> <input name="porcentaje" type="number" min="0" max="100" step="any" placeholder="%" required style={{ width: 60 }} />
      </Form>
      <h4>Tareas (real / lo que creo sacar / de cuánto)</h4>
      {m.tareas.map((t) => <div key={t.id} style={{ marginBottom: 6 }}>
        {t.titulo} {nota(t, "calificacion")} {nota(t, "esperada")} / {t.puntos_max}{" "}
        <select value={t.categoria_id ?? ""} onChange={(e) => cambiar(t, { categoria_id: num(e.target.value) })}><Cats cats={m.categorias} /></select>{" "}
        <button onClick={() => borrar(`/tareas/${t.id}`, t.titulo)}>x</button>
      </div>)}
      <Form boton="Agregar" onSend={(d) => hacer(() => api(`/materias/${m.id}/tareas`, { titulo: d.titulo, puntos_max: Number(d.max), categoria_id: num(d.cat) }))}>
        <input name="titulo" placeholder="Tarea" required /> <input name="max" type="number" min="0" step="any" defaultValue="100" required style={{ width: 70 }} /> <select name="cat"><Cats cats={m.categorias} /></select>
      </Form>
      <p><button onClick={() => borrar(`/materias/${m.id}`, m.nombre)}>Borrar materia</button></p>
    </details>
  );
}
