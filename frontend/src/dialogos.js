// Ventanas propias en lugar de las del navegador
const abrir = (texto, { aceptar = "Aceptar", valor } = {}) => new Promise((resolver) => {
  const d = document.createElement("dialog");
  d.className = "ventana";
  const p = d.appendChild(document.createElement("p"));
  p.textContent = texto;
  let campo;
  if (valor !== undefined) {
    campo = d.appendChild(document.createElement("input"));
    campo.value = valor;
    campo.setAttribute("aria-label", texto);
    campo.onkeydown = (e) => e.key === "Enter" && fin(true);
  }
  const fila = d.appendChild(document.createElement("div"));
  fila.className = "fila";
  const fin = (ok) => { d.close(); d.remove(); resolver(campo ? (ok ? campo.value : null) : ok); };
  for (const [t, ok] of [["Cancelar", false], [aceptar, true]]) {
    const b = fila.appendChild(document.createElement("button"));
    b.type = "button";
    b.textContent = t;
    b.className = ok ? "" : "suave";
    b.onclick = () => fin(ok);
  }
  d.oncancel = (e) => { e.preventDefault(); fin(false); };
  document.body.appendChild(d);
  d.showModal();
});
export const confirmar = (texto) => abrir(texto);
export const pedirTexto = (texto, valor = "") => abrir(texto, { valor, aceptar: "Guardar" });
