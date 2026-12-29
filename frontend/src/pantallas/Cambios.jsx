// Lo que llegó de Classroom: se quita al responder; "Después" lo conserva
import { useState } from "react";
import Cartas from "../componentes/Cartas";
import { corta } from "../util";

export default function Cambios({ lista, hacer, api }) {
  const [abierto, setAbierto] = useState(false);
  const responder = (entregada) => (t) => async () => {
    await api(`/tareas/${t.id}`, { entregada }, "PATCH");
    await api(`/cambios/${t.id}`, null, "DELETE");
  };
  if (!lista.length) return null;
  if (!abierto) return <button className="suave" disabled={!lista.length} onClick={() => setAbierto(true)}>Revisar cambios ({lista.length})</button>;
  return <Cartas items={lista} cancelar={() => setAbierto(false)}
    alTerminar={(r) => { setAbierto(false); hacer(async () => { for (const f of r) await f(); }, "Guardado"); }}
    render={(t) => <><h3>{t.titulo}</h3><p>{t.materia}</p><p>{t.texto}</p><p>{corta(t.fecha)}</p></>}
    acciones={{
      izq: { texto: "No entregada", hacer: responder(false) },
      arriba: { texto: "Después" },
      der: { texto: "Entregada", hacer: responder(true) },
    }} />;
}
