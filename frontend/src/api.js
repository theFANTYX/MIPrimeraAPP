// Todas las llamadas al backend pasan por aquí
export async function api(ruta, datos, metodo = datos ? "POST" : "GET") {
  const r = await fetch("/api" + ruta, {
    method: metodo,
    headers: datos ? { "Content-Type": "application/json" } : {},
    body: datos ? JSON.stringify(datos) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof j.detail === "string" ? j.detail : "Revisa los datos (contraseña: mínimo 8)");
  return j;
}
