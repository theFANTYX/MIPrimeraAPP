// Inicio de sesión y creación de cuenta, en dos pestañas
import { useState } from "react";

export default function Acceso({ entrar, msg, limpiar }) {
  const [nueva, setNueva] = useState(false);
  const [ver, setVer] = useState(false); // mostrar contraseña
  const [aviso, setAviso] = useState("");
  const cargando = msg === "Cargando…";
  const cambiar = (v) => { setNueva(v); setAviso(""); limpiar(); };
  const enviar = (e) => {
    e.preventDefault();
    const { repetir, ...d } = Object.fromEntries(new FormData(e.currentTarget));
    if (nueva && repetir !== d.password) return setAviso("Las contraseñas no coinciden.");
    setAviso("");
    entrar(nueva ? "/auth/registro" : "/auth/login", d);
  };
  const clave = (name, texto, auto) => <label>{texto}<input name={name} type={ver ? "text" : "password"} minLength="8" autoComplete={auto} required /></label>;

  return (
    <div className="acceso">
      <div className="portada"><h1>Mis calificaciones</h1><p>Tus materias, entregas y promedios en un solo lugar.</p></div>
      <form onSubmit={enviar}>
        <div className="pestanas">{[[false, "Iniciar sesión"], [true, "Crear cuenta"]].map(([v, n]) =>
          <button key={n} type="button" aria-pressed={nueva === v} onClick={() => cambiar(v)}>{n}</button>)}</div>
        {nueva && <label>Nombre de usuario<input name="nombre" maxLength="40" autoComplete="nickname" required /></label>}
        <label>Correo<input name="email" type="email" autoComplete="email" required /></label>
        {clave("password", "Contraseña", nueva ? "new-password" : "current-password")}
        {nueva && clave("repetir", "Repite la contraseña", "new-password")}
        <label className="ver"><input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Mostrar contraseña</label>
        {nueva && <small>Usa al menos 8 caracteres.</small>}
        <button disabled={cargando}>{cargando ? "Un momento…" : nueva ? "Crear cuenta" : "Entrar"}</button>
        <p role="status">{aviso || (!cargando && msg)}</p>
        {!nueva && msg?.startsWith("No encontramos") && <button type="button" className="suave" onClick={() => cambiar(true)}>Crear cuenta con este correo</button>}
        {nueva && msg?.includes("ya está registrado") && <button type="button" className="suave" onClick={() => cambiar(false)}>Iniciar sesión con este correo</button>}
      </form>
    </div>
  );
}
