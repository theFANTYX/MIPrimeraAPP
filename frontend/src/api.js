export async function api(ruta, datos) {
  const r = await fetch("/api" + ruta, datos && {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof j.detail === "string" ? j.detail : "Revisa los datos (contraseña: mínimo 8)");
  return j;
}
