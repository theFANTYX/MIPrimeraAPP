import { useEffect, useState } from "react";
import { api } from "./api";
import Form from "./componentes/Form";
import Importador from "./pantallas/Importador";
import Agenda from "./pantallas/Agenda";
import Materia from "./pantallas/Materia";

// Pantalla principal: sesión y lista de materias
export default function App() {
  const [user, setUser] = useState(null);
  const [materias, setMaterias] = useState([]);
  const [importando, setImportando] = useState(false);
  const [msg, setMsg] = useState("");
  const [semestres, setSemestres] = useState([]);
  const [elegido, setElegido] = useState(null);
  const cargar = async () => {
    setSemestres(await api("/semestres")); // primero: acomoda materias antiguas
    setMaterias(await api("/materias"));
  };
  // semestre que se está viendo (por defecto, el más nuevo)
  const actual = semestres.find((s) => s.id === elegido) ?? semestres[semestres.length - 1];
  const delSemestre = materias.filter((m) => m.semestre_id === actual?.id);
  const notas = delSemestre.map((m) => m.promedios.real).filter((n) => n !== null);
  const entrar = async (u) => { setUser(u); await cargar(); };
  useEffect(() => { api("/auth/yo").then(entrar).catch(() => {}); }, []);
  // Ejecuta una acción, muestra mensajes y vuelve a leer las materias
  const hacer = async (fn, listo = "") => {
    setMsg("Cargando…");
    try { await fn(); if (await api("/auth/yo").catch(() => null)) await cargar(); setMsg(listo); return true; }
    catch (e) { setMsg(e.message); return false; }
  };
  return (
    <main className={msg === "Cargando…" ? "ocupado" : ""}>
      <h1>Mis calificaciones</h1>
      <p role="status" style={{ position: "sticky", top: 0, background: "Canvas" }}>{msg}</p>
      {!user ? (
        <form onSubmit={(e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.currentTarget));
          const ruta = e.nativeEvent.submitter.value;
          hacer(async () => entrar(await api(ruta, d)));
        }}>
          <input name="email" type="email" placeholder="correo" required /> <input name="password" type="password" placeholder="contraseña" required />{" "}
          <button value="/auth/login">Entrar</button> <button value="/auth/registro">Crear cuenta</button>
        </form>
      ) : <>
        <p>{user.email} <button onClick={() => hacer(async () => { await api("/auth/logout", null, "POST"); setUser(null); setMaterias([]); setSemestres([]); setElegido(null); setImportando(false); })}>Salir</button></p>
        <p><label>Semestre: <select value={actual?.id ?? ""} onChange={(e) => { setElegido(Number(e.target.value)); setImportando(false); }}>
          {semestres.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
        </select></label>{" "}
          {actual && delSemestre.length === 0 && semestres.length > 1 && <button onClick={() => hacer(async () => { await api(`/semestres/${actual.id}`, null, "DELETE"); setElegido(null); })}>Borrar semestre vacío</button>}
        </p>
        <Form boton="Crear semestre" onSend={(d) => hacer(async () => setElegido((await api("/semestres", d)).id))}>
          <input name="nombre" placeholder="Nuevo semestre" required />
        </Form>
        {user.classroom_activo && <p>
          <a href="/api/google/conectar">{user.classroom ? "Reconectar" : "Conectar"} Google</a>{" "}
          {user.classroom && <button onClick={() => setImportando(true)}>Importar de Classroom</button>}
        </p>}
        {importando && <Importador key={actual?.id} semestre={actual?.id} hacer={hacer} cerrar={() => setImportando(false)} />}
        <Agenda materias={delSemestre} entregar={(t) => hacer(() => api(`/tareas/${t.id}`, { entregada: true }, "PATCH"))} />
        {user.classroom && <p>
          <button onClick={() => hacer(() => api("/calendario/sincronizar", null, "POST"), "Calendario actualizado")}>Enviar fechas a Google Calendar</button>{" "}
          <a href="https://calendar.google.com" target="_blank" rel="noreferrer">Ver mi calendario</a>
        </p>}
        <h3>Materias de {actual?.nombre}</h3>
        {notas.length > 0 && <p>Promedio del semestre: <b>{(notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(2)}</b></p>}
        {delSemestre.map((m) => <Materia key={m.id} m={m} hacer={hacer} semestres={semestres} />)}
        <Form boton="Crear materia" onSend={(d) => hacer(() => api("/materias", { ...d, semestre_id: actual.id }))}>
          <input name="nombre" placeholder="Nueva materia" required />
        </Form>
      </>}
    </main>
  );
}
