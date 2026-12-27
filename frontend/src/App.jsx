import { useEffect, useState } from "react";
import { api } from "./api";
import Form from "./componentes/Form";
import Importador from "./pantallas/Importador";
import Materia from "./pantallas/Materia";

// Pantalla principal: sesión y lista de materias
export default function App() {
  const [user, setUser] = useState(null);
  const [materias, setMaterias] = useState([]);
  const [importando, setImportando] = useState(false);
  const [msg, setMsg] = useState("");
  const cargar = async () => setMaterias(await api("/materias"));
  const entrar = async (u) => { setUser(u); await cargar(); };
  useEffect(() => { api("/auth/yo").then(entrar).catch(() => {}); }, []);
  // Ejecuta una acción, muestra mensajes y vuelve a leer las materias
  const hacer = async (fn, listo = "") => {
    setMsg("Cargando…");
    try { await fn(); if (await api("/auth/yo").catch(() => null)) await cargar(); setMsg(listo); return true; }
    catch (e) { setMsg(e.message); return false; }
  };
  return (
    <main>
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
        <p>{user.email} <button onClick={() => hacer(async () => { await api("/auth/logout", null, "POST"); setUser(null); setMaterias([]); setImportando(false); })}>Salir</button></p>
        {user.classroom_activo && <p>
          <a href="/api/google/conectar">{user.classroom ? "Reconectar" : "Conectar"} Classroom</a>{" "}
          {user.classroom && <button onClick={() => setImportando(true)}>Importar de Classroom</button>}
        </p>}
        {importando && <Importador hacer={hacer} cerrar={() => setImportando(false)} />}
        <h3>Materias</h3>
        {materias.map((m) => <Materia key={m.id} m={m} hacer={hacer} />)}
        <Form boton="Crear materia" onSend={(d) => hacer(() => api("/materias", d))}>
          <input name="nombre" placeholder="Nueva materia" required />
        </Form>
      </>}
    </main>
  );
}
