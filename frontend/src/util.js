// Ayudas pequeñas
export const pendiente = (t) => !t.entregada && !t.ignorada && t.calificacion === null;
// "" del formulario se guarda como null (sin dato)
export const num = (v) => (v === "" ? null : Number(v));
export const clave = (d) => d.toLocaleDateString("en-CA"); // AAAA-MM-DD local
export const dia = (f) => (!f ? "" : f.includes("T") ? clave(new Date(f)) : f);
export const corta = (f) => (f ? new Date(`${dia(f)}T12:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "Sin fecha");
export const color = (m) => m.color ?? `hsl(${(m.id * 137 + 215) % 360} 55% 40%)`; // el elegido o uno automático
// Tema: "", "claro" u "oscuro"; sin argumento aplica el guardado
export const temaGuardado = () => { try { return localStorage.getItem("tema") ?? ""; } catch { return ""; } };
export const tema = (t = temaGuardado()) => { document.documentElement.dataset.tema = t; try { localStorage.setItem("tema", t); } catch { /* sin almacenamiento */ } };
// Escala de los promedios (10 o 100); la meta se guarda siempre sobre 10
export let escala = 10;
export const ponerEscala = (e) => { escala = e || 10; };
export const aEscala = (meta) => (meta == null ? null : Math.round(meta * escala) / 10);
// Qué promedio hace falta en lo pendiente para llegar a la meta
export function necesito(m) {
  const { minimo, maximo } = m.promedios;
  if (m.meta == null || minimo === null || maximo <= minimo) return null;
  const x = (m.meta * 10 - minimo) / (maximo - minimo);
  if (x <= 0) return "¡Ya aseguraste tu meta!";
  if (x > 1) return `Tu meta ya no se alcanza: lo máximo es ${Math.round(maximo * escala / 10) / 10}.`;
  return `Para tu meta necesitas promediar ${(Math.ceil(x * escala * 10) / 10).toFixed(1)} de ${escala} en lo que falta.`;
}
// Rojo si ya venció; amarillo si es hoy o mañana
export const urgencia = (f) => (dia(f) < clave(new Date()) ? "vencida" : dia(f) <= clave(new Date(Date.now() + 86400000)) ? "pronto" : "");
// Categorías en orden de árbol; las subcategorías llevan "—" delante
export const arbol = (cats, padre = null, nivel = 0) => cats.filter((c) => (c.padre_id ?? null) === padre)
  .flatMap((c) => [{ ...c, etiqueta: "— ".repeat(nivel) + c.nombre }, ...arbol(cats, c.id, nivel + 1)]);
