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
  ["tiempo", "Recientes o antiguas pesan más", "Peso creciente según la fecha. Se elige en cada categoría."],
  ["opcionales", "Categorías opcionales", "Solo cuentan si te suben el promedio."],
  ["dinamicos", "Pesos dinámicos", "El porcentaje más alto va a tu mejor categoría."],
  ["final", "Examen final sustituto", "Reemplaza tu peor nota si te fue mejor."],
  ["recuperacion", "Recuperación", "Segunda oportunidad en una actividad, con tope opcional."],
  ["mejora", "Bono por mejora", "Puntos si tu última nota supera a la primera."],
  ["automin", "Mínimo automático", "Ninguna calificación baja de cierto porcentaje."],
  ["asistencia", "Asistencia como requisito", "Avisa si no cumples la asistencia mínima."],
  ["puntos", "Puntos distintos de 10 y 100", "Actividades que valen 20, 50, 200…"],
  ["letras", "Letras o niveles", "Muestra tu promedio como letra o nivel."],
];

export function Interruptores({ user, guardar }) {
  const f = { activas: [], letras: "", ...user.funciones };
  return (
    <section>
      {[["Actividades", ["extra", "estados", "pesos", "recuperacion", "final", "puntos"]], ["Categorías", ["subcategorias", "seleccion", "tiempo", "opcionales", "dinamicos"]],
        ["Promedio final", ["tope", "limites", "letras", "mejora", "automin"]], ["Requisitos", ["requisitos", "asistencia"]]].map(([grupo, claves]) =>
        <details key={grupo}><summary>{grupo} ({claves.filter((x) => f.activas.includes(x)).length} activas)</summary>
      {LISTA.filter(([k]) => claves.includes(k)).map(([k, n, d]) => <label key={k}><input type="checkbox" checked={f.activas.includes(k)}
        onChange={(e) => guardar({ ...f, activas: e.target.checked ? [...f.activas, k] : f.activas.filter((x) => x !== k) })} /> {n}<br /><small>{d}</small></label>)}
        </details>)}
      {f.activas.includes("letras") && <label>Equivalencias (mínimo en % = nombre)
        <input defaultValue={f.letras || "90=A,80=B,70=C,60=D,0=F"} maxLength="300" onBlur={(e) => e.target.value !== f.letras && guardar({ ...f, letras: e.target.value })} /></label>}
    </section>
  );
}

const NOMBRES = { estados: "Exentas y ausentes", pesos: "Pesos por actividad", seleccion: "Selección de notas", limites: "Redondeo y mínimo", tiempo: "Peso por fecha", opcionales: "Categorías opcionales", dinamicos: "Pesos dinámicos", final: "Examen sustituto", recuperacion: "Recuperación", automin: "Mínimo automático", mejora: "Bono por mejora" };
const pts = (n) => Math.round(n * escala) / 100;

export function Desglose({ m }) {
  const p = m.promedios;
  const especiales = m.tareas.filter((t) => t.extra_puntos !== null);
  return (
    <>
      {letra(p.real) && <p className="necesito">Nivel: {letra(p.real)}</p>}
      {p.requisitos.map((q, i) => <p key={i} className={q.cumple === false ? "falla" : "pista fija"}>
        {q.cumple === null ? "Falta calificar" : q.cumple ? "✓ Cumples" : "✗ No cumples"} el mínimo de {q.minimo}% en {q.nombre}</p>)}
      {p.real !== null && <details className="panel">
        <summary>Cómo se calcula</summary>
        {p.desglose.map((d, i) => <p key={i}>{d.nombre}: {d.valor}% (vale {d.peso}%)</p>)}
        {!p.desglose.length && <p>Todas las actividades cuentan juntas.</p>}
        {p.descartadas.length > 0 && <p>No se cuentan: {p.descartadas.join(", ")}</p>}
        {p.cambios.map((c) => <p key={c}>{c}</p>)}
        {especiales.map((t) => <p key={t.id}>Especial: {t.titulo} ({t.extra_puntos} puntos)</p>)}
        {Object.entries(p.efectos).map(([k, v]) => <p key={k}>{NOMBRES[k]}: {v > 0 ? "+" : ""}{pts(v)}</p>)}
        <p><b>Promedio: {pts(p.real)}</b></p>
        <small>Las categorías sin calificaciones todavía no cuentan; su peso se reparte entre las demás.</small>
      </details>}
      {activa("estados") && m.tareas.some((t) => t.estado === "exenta") && <p className="pista">Las actividades exentas no cuentan.</p>}
    </>
  );
}

// Reglas de toda la materia (solo las activadas)
export function ReglasMateria({ m, editar }) {
  return [["mejora", "mejora", "Puntos por mejorar (sobre 100)"], ["recuperacion", "recup_max", "Máximo en recuperación (%)"],
    ["automin", "auto_min", "Calificación mínima automática (%)"], ["asistencia", "asistencia", "Tu asistencia (%)"], ["asistencia", "asistencia_min", "Asistencia mínima (%)"]]
    .filter(([f]) => activa(f)).map(([, k, texto]) => <label key={k}>{texto} <input type="number" min="0" max="100" defaultValue={m[k] ?? ""}
      onBlur={(e) => editar({ [k]: e.target.value === "" ? null : Number(e.target.value) })} /></label>);
}
