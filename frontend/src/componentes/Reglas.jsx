// Funciones extra: interruptores en Ajustes y desglose en la materia
import { activa, escala, letra } from "../util";

const LISTA = [
  ["extra", "Puntos extra y descuentos", "Actividades especiales (usa números negativos para restar)."],
  ["tope", "Más de 100%", "Profesores que califican con 110% o más."],
  ["subcategorias", "Categorías dentro de categorías", ""],
  ["estados", "Exentas, ausentes e incompletas", "Exenta no cuenta; ausente vale 0; pendiente e incompleta aún no cuentan."],
  ["pesos", "Peso por actividad", "Unas actividades valen más que otras dentro de su categoría."],
  ["seleccion", "Quitar peores o contar mejores", "Se configura al editar cada categoría."],
  ["requisitos", "Mínimos obligatorios", "Avisa si no cumples el mínimo de una actividad o categoría."],
  ["limites", "Redondeo y mínimo final", "Se configura en la Meta de cada materia."],
  ["letras", "Letras o niveles", "Muestra tu promedio como letra o nivel."],
];

export function Interruptores({ user, guardar }) {
  const f = { activas: [], letras: "", ...user.funciones };
  return (
    <section>
      {LISTA.map(([k, n, d]) => <label key={k}><input type="checkbox" checked={f.activas.includes(k)}
        onChange={(e) => guardar({ ...f, activas: e.target.checked ? [...f.activas, k] : f.activas.filter((x) => x !== k) })} /> {n}<br /><small>{d}</small></label>)}
      {f.activas.includes("letras") && <label>Equivalencias (mínimo en % = nombre)
        <input defaultValue={f.letras || "90=A,80=B,70=C,60=D,0=F"} maxLength="300" onBlur={(e) => e.target.value !== f.letras && guardar({ ...f, letras: e.target.value })} /></label>}
    </section>
  );
}

const NOMBRES = { estados: "Exentas y ausentes", pesos: "Pesos por actividad", seleccion: "Selección de notas", limites: "Redondeo y mínimo" };
const pts = (n) => Math.round(n * escala) / 100;

export function Desglose({ m }) {
  const p = m.promedios;
  const especiales = m.tareas.filter((t) => t.extra_puntos !== null);
  return (
    <>
      {letra(p.real) && <p className="necesito">Nivel: {letra(p.real)}</p>}
      {p.requisitos.map((q, i) => <p key={i} className={q.cumple === false ? "falla" : "pista"}>
        {q.cumple === null ? "Falta calificar" : q.cumple ? "✓ Cumples" : "✗ No cumples"} el mínimo de {q.minimo}% en {q.nombre}</p>)}
      {p.real !== null && <details className="panel">
        <summary>Cómo se calcula</summary>
        {p.desglose.map((d, i) => <p key={i}>{d.nombre}: {d.valor}% (vale {d.peso}%)</p>)}
        {!p.desglose.length && <p>Todas las actividades cuentan juntas.</p>}
        {p.descartadas.length > 0 && <p>No se cuentan: {p.descartadas.join(", ")}</p>}
        {especiales.map((t) => <p key={t.id}>Especial: {t.titulo} ({t.extra_puntos} puntos)</p>)}
        {Object.entries(p.efectos).map(([k, v]) => <p key={k}>{NOMBRES[k]}: {v > 0 ? "+" : ""}{pts(v)}</p>)}
        <p><b>Promedio: {pts(p.real)}</b></p>
        <small>Las categorías sin calificaciones todavía no cuentan; su peso se reparte entre las demás.</small>
      </details>}
      {activa("estados") && m.tareas.some((t) => t.estado === "exenta") && <p className="pista">Las actividades exentas no cuentan.</p>}
    </>
  );
}
