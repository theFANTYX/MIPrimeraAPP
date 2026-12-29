import { useEffect, useState } from "react";
import { api } from "./api";
import { color } from "./util";
import Form from "./componentes/Form";
import Importador from "./pantallas/Importador";
import Acceso from "./pantallas/Acceso";
import Agenda from "./pantallas/Agenda";
import Calendario from "./pantallas/Calendario";
import Materia from "./pantallas/Materia";

// Pantalla principal: sesión y lista de materias
export default function App() {
  const [user, setUser] = useState(null);
  const [materias, setMaterias] = useState([]);
  const [importando, setImportando] = useState(false);
  const [msg, setMsg] = useState("");
  const [pestana, setPestana] = useState("materias");
  const [abierta, setAbierta] = useState(null); // materia abierta
  const [semestres, setSemestres] = useState([]);
  const [elegido, setElegido] = useState(null);
  const cargar = async () => {
    setSemestres(await api("/semestres")); // primero: acomoda materias antiguas
    setMaterias(await api("/materias"));
  };
  // semestre que se está viendo (por defecto, el más nuevo)
  const actual = semestres.find((s) => s.id === elegido) ?? semestres[semestres.length - 1];
  const delSemestre = materias.filter((m) => m.semestre_id === actual?.id);
  const [nuevoSem, setNuevoSem] = useState(false);
  const materia = delSemestre.find((m) => m.id === abierta);
  const notas = delSemestre.map((m) => m.promedios.real).filter((n) => n !== null);
  const entrar = async (u) => { setUser(u); await cargar(); };
  useEffect(() => { api("/auth/yo").then(entrar).catch(() => {}); }, []);
  // Ejecuta una acción, muestra mensajes y vuelve a leer las materias
  const hacer = async (fn, listo = "") => {
    setMsg("Cargando…");
    try { const texto = await fn(); if (await api("/auth/yo").catch(() => null)) await cargar(); setMsg(typeof texto === "string" ? texto : listo); return true; }
    catch (e) { setMsg(e.message); return false; }
  };
  if (!user) return <Acceso msg={msg} entrar={(ruta, d) => hacer(async () => entrar(await api(ruta, d)))} />;
  const salir = () => hacer(async () => { await api("/auth/logout", null, "POST"); setUser(null); setMaterias([]); setSemestres([]); setElegido(null); setImportando(false); setAbierta(null); setPestana("materias"); });
  return (
    <main className={msg === "Cargando…" ? "ocupado" : ""}>
      <header className="barra">
        <h1>Mis calificaciones</h1>
        {user.classroom_activo && (user.classroom
          ? <button onClick={() => setImportando(true)}>Importar Classroom</button>
          : <a className="boton" href="/api/google/conectar">Conectar Google</a>)}
        <details className="menu perfil">
          <summary aria-label="Mi cuenta">{user.email[0].toUpperCase()}</summary>
          <div>
            <small>{user.email}</small>
            {user.classroom_activo && <a href="/api/google/conectar">{user.classroom ? "Reconectar" : "Conectar"} Google</a>}
            <button className="suave" onClick={salir}>Salir</button>
          </div>
        </details>
      </header>
      <p role="status" className="aviso">{msg}</p>
      <>
        <div className="semestre">
          <select aria-label="Semestre" value={actual?.id ?? ""} onChange={(e) => { setElegido(Number(e.target.value)); setImportando(false); setAbierta(null); }}>
            {semestres.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>
          <button className="suave redondo" aria-label="Nuevo semestre" onClick={() => setNuevoSem(!nuevoSem)}>+</button>
          {actual && delSemestre.length === 0 && semestres.length > 1 && <button className="enlace" onClick={() => hacer(async () => { await api(`/semestres/${actual.id}`, null, "DELETE"); setElegido(null); })}>Borrar semestre vacío</button>}
        </div>
        {nuevoSem && <Form boton="Crear semestre" onSend={(d) => hacer(async () => { setElegido((await api("/semestres", d)).id); setNuevoSem(false); })}>
          <input name="nombre" placeholder="Nombre del semestre" required autoFocus />
        </Form>}
        {importando && <Importador key={actual?.id} semestre={actual?.id} hacer={hacer} cerrar={() => setImportando(false)} />}
        <nav>{[["materias", "Materias"], ["calendario", "Calendario"]].map(([k, n]) =>
          <button key={k} className={pestana === k ? "activa" : "suave"} onClick={() => { setPestana(k); setAbierta(null); }}>{n}</button>)}</nav>
        {pestana === "calendario" ? <Calendario todas={materias} semestres={semestres} semestre={actual?.id} materias={delSemestre} conectado={user.classroom} hacer={hacer} api={api} />
          : materia ? <Materia key={materia.id} m={materia} hacer={hacer} semestres={semestres} volver={() => setAbierta(null)} /> : <>
            <Agenda materias={delSemestre} hacer={hacer} api={api} />
            {notas.length > 0 && <p>Promedio del semestre: <b>{(notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(2)}</b></p>}
            <div className="rejilla">{delSemestre.map((m) => <button key={m.id} className="tarjeta" onClick={() => setAbierta(m.id)}>
              <span className="banner" style={{ background: color(m.id) }}>{m.nombre}</span>
              <span>{m.promedios.real ?? "Sin calificar"}</span>
              <small>{m.tareas.filter((t) => !t.entregada && t.calificacion === null).length} pendientes</small>
            </button>)}</div>
            <Form boton="Crear materia" onSend={(d) => hacer(() => api("/materias", { ...d, semestre_id: actual.id }))}>
              <input name="nombre" placeholder="Nueva materia" required />
            </Form>
          </>}
      </>
    </main>
  );
}
