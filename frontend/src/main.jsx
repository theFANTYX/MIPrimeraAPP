import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { api } from "./api";

function App() {
  const [user, setUser] = useState(null);
  const [f, setF] = useState({ email: "", password: "" });
  const [cursos, setCursos] = useState([]);
  const [msg, setMsg] = useState("");
  useEffect(() => { api("/auth/yo").then(setUser).catch(() => {}); }, []);
  const hacer = (fn) => () => { setMsg(""); fn().catch((e) => setMsg(e.message)); };
  const campo = (k, type) => (
    <input type={type} placeholder={k} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
  );
  return (
    <main style={{ fontFamily: "system-ui", maxWidth: 420, margin: "2rem auto", padding: 16, display: "grid", gap: 8 }}>
      <h1>Mis calificaciones</h1>
      {!user ? <>
        {campo("email", "email")}{campo("password", "password")}
        <button onClick={hacer(async () => setUser(await api("/auth/login", f)))}>Entrar</button>
        <button onClick={hacer(async () => setUser(await api("/auth/registro", f)))}>Crear cuenta</button>
      </> : <>
        <p>{user.email}</p>
        {user.classroom_activo && <a href="/api/google/conectar">{user.classroom ? "Reconectar" : "Conectar"} Classroom</a>}
        {user.classroom && <button onClick={hacer(async () => { setMsg("Importando…"); setCursos((await api("/google/datos")).materias); setMsg("Listo"); })}>Importar de Classroom</button>}
        <ul>{cursos.map((c) => <li key={c.id_externo}>{c.nombre}
          <ul>{c.actividades.map((a) => <li key={a.id_externo}>{a.titulo}: {a.calificacion ?? "sin calificar"} / {a.puntos_maximos ?? "-"}</li>)}</ul></li>)}</ul>
        <button onClick={hacer(async () => { await api("/auth/logout", {}); setUser(null); setCursos([]); })}>Salir</button>
      </>}
      <p role="alert">{msg}</p>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
