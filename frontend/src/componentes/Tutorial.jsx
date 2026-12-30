// Tutoriales cortos: salen una vez; en Ajustes se pueden volver a activar
import Personaje from "./Personaje";
import { useState } from "react";
import { api } from "../api";

const TUTORIALES = {
  inicio: ["tu inicio", ["Aquí están tus materias. Toca una para entrar.", "Usa Pendientes y Calificar para ponerte al día.", "Con la flecha cambias de semestre y con + creas otro."]],
  materia: ["las materias", ["Añade actividades y categorías con los botones de arriba.", "Ponte una meta y te diremos cuánto necesitas.", "Calcular promedio te muestra cómo vas."]],
  actividad: ["las actividades", ["Pon tu calificación o lo que crees que sacarás.", "No olvides tocar “Aceptar cambios”."]],
  calendario: ["el calendario", ["Aquí ves tus actividades por fecha.", "Toca un día para ver lo que hay."]],
};

// Lo visto se guarda en la cuenta (sin pantalla de carga), así vale en cualquier dispositivo
let usuario = null;
export const usuarioTutorial = (u) => { usuario = u; };
const vistos = () => usuario?.tutoriales ?? {};
const marcar = (id, visto) => {
  usuario.tutoriales = { ...vistos(), [id]: visto };
  api("/auth/yo", { tutoriales: usuario.tutoriales }, "PUT").catch(() => {}); // si falla, volverá a salir
};

export default function Tutorial({ id }) {
  const [paso, setPaso] = useState(vistos()[id] ? null : 0);
  if (paso === null || vistos().tips === false) return null;
  const [nombre, pasos] = TUTORIALES[id];
  const cerrar = () => { marcar(id, true); setPaso(null); };
  return (
    <div className="tutorial" role="dialog" aria-modal="true" aria-label={`Tutorial de ${nombre}`}>
      <div>
        <Personaje n="rumbo-lee" tam={96} />
        <small>{paso + 1} de {pasos.length}</small>
        <p>{pasos[paso]}</p>
        <button className="suave" onClick={cerrar}>Omitir</button>
        <button onClick={() => (paso + 1 < pasos.length ? setPaso(paso + 1) : cerrar())}>{paso + 1 < pasos.length ? "Siguiente" : "Entendido"}</button>
      </div>
    </div>
  );
}

export function AjustesTutoriales() {
  const [v, setV] = useState(vistos);
  return (
    <section>
      <h3>Ayudas</h3>
      <label><input type="checkbox" checked={v.tips !== false} onChange={(e) => { marcar("tips", e.target.checked); document.documentElement.dataset.tips = e.target.checked ? "" : "no"; setV({ ...v, tips: e.target.checked }); }} /> Mostrar notas, botones “?” y tutoriales</label>
      <h3>Tutoriales</h3>
      {Object.entries(TUTORIALES).map(([id, [nombre]]) => <label key={id}>
        <input type="checkbox" checked={!v[id]} onChange={(e) => { marcar(id, !e.target.checked); setV({ ...v, [id]: !e.target.checked }); }} /> Activar tutorial de {nombre} nuevamente</label>)}
    </section>
  );
}
