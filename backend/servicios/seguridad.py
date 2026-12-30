"""Límite de intentos, códigos de recuperación y cabeceras de seguridad."""
import secrets
import time
from fastapi import HTTPException
from pwdlib import PasswordHash

hasher = PasswordHash.recommended()
_fallos = {}  # clave -> horas de los fallos (en memoria: se borra al reiniciar)

def revisar(clave):
    _fallos[clave] = [h for h in _fallos.get(clave, []) if time.time() - h < 300]
    if len(_fallos[clave]) >= 5:
        raise HTTPException(429, "Demasiados intentos. Espera 5 minutos.")

def fallo(clave):
    _fallos.setdefault(clave, []).append(time.time())

def exigir_clave(u, password):
    """Pide la contraseña antes de algo delicado, con límite de intentos."""
    revisar(f"clave:{u.id}")
    if not hasher.verify(password, u.password_hash):
        fallo(f"clave:{u.id}")
        raise HTTPException(403, "Contraseña incorrecta")

def limpiar_codigo(c):
    return "".join(x for x in c.upper() if x.isalnum())

def nuevo_codigo(u):
    """Guarda solo el hash; el código se muestra una única vez."""
    letras = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # sin 0/O ni 1/I/L
    c = "".join(secrets.choice(letras) for _ in range(16))
    u.codigo_hash = hasher.hash(c)
    return "-".join(c[i:i + 4] for i in range(0, 16, 4))

CABECERAS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
                               "object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
}
