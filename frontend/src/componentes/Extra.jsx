// Campos de una actividad especial (puntos extra) y cómo se guardan
import { arbol } from "../util";

export const destino = (t) => (t.extra_tarea_id ? `t:${t.extra_tarea_id}` : t.extra_categoria_id ? `c:${t.extra_categoria_id}` : "materia");

export const datosExtra = (puntos, sobre) => ({
  extra_puntos: puntos,
  extra_tarea_id: sobre.startsWith("t:") ? Number(sobre.slice(2)) : null,
  extra_categoria_id: sobre.startsWith("c:") ? Number(sobre.slice(2)) : null,
});

export default function CamposExtra({ m, propia, puntos, sobre, onChange }) {
  return (
    <>
      <label>Puntos extra que da <input type="number" min="0" step="any" value={puntos ?? ""} onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value), sobre)} /></label>
      <label>¿Sobre qué? <select value={sobre} onChange={(e) => onChange(puntos, e.target.value)}>
        <option value="materia">Toda la materia</option>
        <optgroup label="Categoría">{arbol(m.categorias).map((c) => <option key={c.id} value={`c:${c.id}`}>{c.etiqueta}</option>)}</optgroup>
        <optgroup label="Actividad">{m.tareas.filter((t) => t.id !== propia && t.extra_puntos === null).map((t) => <option key={t.id} value={`t:${t.id}`}>{t.titulo}</option>)}</optgroup>
      </select></label>
      <small>{sobre.startsWith("t:") ? "Se suman a los puntos de esa actividad." : "Se suman sobre 100 (5 puntos = 0.5 en escala de 10)."} Si la calificas, se dan en proporción a lo que saques.</small>
    </>
  );
}
