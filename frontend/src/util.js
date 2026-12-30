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
