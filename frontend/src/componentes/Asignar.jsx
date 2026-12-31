// Mete actividades sin categoría a una categoría, carta por carta; guarda al final
import Personaje from "./Personaje";
import { confirmar } from "../dialogos";
import { useState } from "react";
import Cartas from "./Cartas";
import Cats from "./OpcionesCategoria";
import { api } from "../api";

export default function Asignar({ m, c, hacer, volver }) {
  const [lista] = useState(() => m.tareas.filter((t) => t.categoria_id === null && t.extra_puntos === null));
  const [otra, setOtra] = useState(null);
  const fin = (r) => { volver(); hacer(async () => { for (const [id, categoria_id] of r) await api(`/tareas/${id}`, { categoria_id }, "PATCH"); }, "Guardado"); };
  return (
    <article className="pantalla">
      <button className="suave" onClick={async () => (!lista.length || (await confirmar("¿Cancelar? No se guardará lo que elegiste."))) && volver()}>‹ Cancelar</button>
      <h3>¿Van en {c.nombre}?</h3>
      {!lista.length && <><Personaje n="rumbo-calmado" tam={110} /><p>No hay actividades sin categoría.</p></>}
      <Cartas items={lista} cancelar={volver} alTerminar={fin}
        render={(t, elegir) => <><h3>{t.titulo}</h3>
          {otra === t.id && <label>Mover a <select defaultValue="" onChange={(e) => { setOtra(null); elegir([t.id, Number(e.target.value)]); }}><Cats cats={m.categorias.filter((x) => x.id !== c.id)} /></select></label>}</>}
        acciones={{
          izq: { texto: "No" },
          arriba: { texto: "Otra categoría", puede: (t) => { setOtra(t.id); return false; } },
          der: { texto: "Sí", hacer: (t) => [t.id, c.id] },
        }} />
    </article>
  );
}
