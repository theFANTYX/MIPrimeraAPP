// Lo que llegó de Classroom: se quita al responder; "Después" lo conserva
import Cartas from "../componentes/Cartas";
import { api } from "../api";
import { corta } from "../util";

export default function Cambios({ lista, hacer, volver }) {
  const responder = (entregada) => (t) => async () => {
    await api(`/tareas/${t.id}`, { entregada }, "PATCH");
    await api(`/cambios/${t.id}`, null, "DELETE");
  };
  return (
    <article className="pantalla">
      <button className="suave" onClick={volver}>‹ Volver</button>
      <h3>Revisar cambios</h3>
      <Cartas items={lista} cancelar={volver}
        alTerminar={(r) => { volver(); hacer(async () => { for (const f of r) await f(); }, "Guardado"); }}
        render={(t) => <><h3>{t.titulo}</h3><p>{t.materia}</p><p>{t.texto}</p><p>{corta(t.fecha)}</p></>}
        acciones={{
          izq: { texto: "No entregada", hacer: responder(false) },
          arriba: { texto: "Después" },
          der: { texto: "Entregada", hacer: responder(true) },
        }} />
    </article>
  );
}
