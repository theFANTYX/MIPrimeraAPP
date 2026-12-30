"""Funciones de base de datos y permisos que usan varias rutas."""
from fastapi import HTTPException
from sqlalchemy import select
from modelos.academico import Categoria, Materia, Semestre, Tarea

def fila(o):
    """Convierte un registro de la base en diccionario (JSON)."""
    return {c.name: getattr(o, c.name) for c in o.__table__.columns}

def mia(db, u, materia_id) -> Materia:
    """Seguridad: solo deja tocar materias del usuario que inició sesión."""
    m = db.get(Materia, materia_id)
    if not m or m.user_id != u.id:
        raise HTTPException(404, "Materia no encontrada")
    return m

def hija(db, u, modelo, id):
    o = db.get(modelo, id)
    if not o:
        raise HTTPException(404, "No encontrado")
    mia(db, u, o.materia_id)
    return o

def lista(db, modelo, materia_id):
    return db.scalars(select(modelo).where(modelo.materia_id == materia_id).order_by(modelo.id)).all()

def validar_categoria(db, materia_id, categoria_id):
    if categoria_id is not None:
        c = db.get(Categoria, categoria_id)
        if not c or c.materia_id != materia_id:
            raise HTTPException(400, "Esa categoría no es de esta materia")

def validar_suma(db, materia_id, nuevo, excepto=None, padre_id=None):
    validar_categoria(db, materia_id, padre_id)
    limite = 100 if padre_id else db.get(Materia, materia_id).tope or 100
    total = sum(c.porcentaje for c in lista(db, Categoria, materia_id) if c.id != excepto and c.padre_id == padre_id)
    if total + nuevo > limite + 0.001:
        raise HTTPException(400, f"Los porcentajes pasan de {limite:g} (ya usas {total:g})")

def guardar(db, o):
    db.add(o)
    db.commit()
    return fila(o)

def valores(d, **kw):
    v = d.model_dump(**kw)
    if v.get("fecha"):
        v["fecha"] = str(v["fecha"])
    return v

def igual(a, b):
    return a.strip().casefold() == b.strip().casefold()

def mi_semestre(db, u, semestre_id) -> Semestre:
    s = db.get(Semestre, semestre_id) if semestre_id else None
    if not s or s.user_id != u.id:
        raise HTTPException(404, "Semestre no encontrado")
    return s

def validar_extra(db, materia_id, cambios, propia=None):
    """El destino de unos puntos extra debe ser de la misma materia y no otra especial."""
    validar_categoria(db, materia_id, cambios.get("extra_categoria_id"))
    if (i := cambios.get("extra_tarea_id")) is not None:
        t = db.get(Tarea, i)
        if not t or t.materia_id != materia_id or i == propia or t.extra_puntos is not None:
            raise HTTPException(400, "Esa actividad no puede recibir los puntos")
