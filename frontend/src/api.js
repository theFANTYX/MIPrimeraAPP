// Todas las llamadas al backend pasan por aquí
export async function api(ruta, datos, metodo = datos ? "POST" : "GET") {
  let r;
  try {
    r = await fetch("/api" + ruta, {
    method: metodo,
    headers: datos ? { "Content-Type": "application/json" } : {},
    body: datos ? JSON.stringify(datos) : undefined,
  });
  } catch {
    throw new Error("Sin conexión. Revisa tu internet.");
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof j.detail === "string" ? j.detail : r.status === 422 ? "Revisa los datos: no dejes nombres vacíos ni números negativos (contraseña: mínimo 8)" : "Algo falló en el servidor. Intenta de nuevo.");
  return j;
}
