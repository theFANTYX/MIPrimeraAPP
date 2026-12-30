// Inicio de sesión y creación de cuenta
import { useState } from "react";

export default function Acceso({ entrar, msg }) {
  const [nueva, setNueva] = useState(false);
  return (
    <div className="acceso">
      <div className="portada"><h1>Mis calificaciones</h1><p>Tus materias, entregas y promedios en un solo lugar.</p></div>
      <form onSubmit={(e) => { e.preventDefault(); entrar(nueva ? "/auth/registro" : "/auth/login", Object.fromEntries(new FormData(e.currentTarget))); }}>
        <h2>{nueva ? "Crea tu cuenta" : "Inicia sesión"}</h2>
        {nueva && <label>Nombre de usuario<input name="nombre" maxLength="40" autoComplete="nickname" required /></label>}
        <label>Correo<input name="email" type="email" autoComplete="email" required /></label>
        <label>Contraseña<input name="password" type="password" minLength="8" autoComplete={nueva ? "new-password" : "current-password"} required /></label>
        {nueva && <small>Usa al menos 8 caracteres.</small>}
        <button>{nueva ? "Crear cuenta" : "Entrar"}</button>
        <p role="status">{msg}</p>
        <button type="button" className="enlace" onClick={() => setNueva(!nueva)}>{nueva ? "Ya tengo cuenta" : "Crear una cuenta nueva"}</button>
      </form>
    </div>
  );
}
