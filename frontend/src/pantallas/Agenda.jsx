// Lo que falta por entregar en el semestre (manual o importado)
const vence = (f) => new Date(f.includes("T") ? f : `${f}T23:59:00`);

export default function Agenda({ materias, entregar }) {
  const pendientes = materias
    .flatMap((m) => m.tareas.map((t) => ({ ...t, materia: m.nombre })))
    .filter((t) => !t.entregada && t.calificacion === null)
    .sort((a, b) => (a.fecha ?? "9999").localeCompare(b.fecha ?? "9999"));
  const grupos = [
    ["Atrasadas", pendientes.filter((t) => t.fecha && vence(t.fecha) < new Date())],
    ["Próximas", pendientes.filter((t) => t.fecha && vence(t.fecha) >= new Date())],
    ["Sin fecha", pendientes.filter((t) => !t.fecha)],
  ];
  return (
    <details open>
      <summary><b>Pendientes ({pendientes.length})</b></summary>
      {grupos.map(([nombre, lista]) => lista.length > 0 && <div key={nombre}>
        <h4>{nombre}</h4>
        {lista.map((t) => <div key={t.id}>
          {t.fecha && vence(t.fecha).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" })} · {t.titulo} ({t.materia}){" "}
          {t.enlace && <a href={t.enlace} target="_blank" rel="noreferrer">Abrir </a>}
          <button onClick={() => entregar(t)}>Ya la entregué</button>
        </div>)}
      </div>)}
    </details>
  );
}
