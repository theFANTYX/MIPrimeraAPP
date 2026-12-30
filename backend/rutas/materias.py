"""Crear, ver, editar y borrar materias."""
from fastapi import APIRouter, Depends
from modelos.usuario import User
from nucleo.db import get_db
from servicios.sesion import usuario_actual
from sqlalchemy import delete, select
from esquemas import MateriaIn
from modelos.academico import Categoria, Materia, MateriaBorrada, Tarea
from servicios.consultas import guardar, mi_semestre, mia
from servicios.promedios import detalle

router = APIRouter(prefix="/api")

@router.get("/materias")
def materias(u: User = Depends(usuario_actual), db=Depends(get_db)):
    return [detalle(db, m, u) for m in db.scalars(select(Materia).where(Materia.user_id == u.id))]

@router.post("/materias")
def crear_materia(d: MateriaIn, u: User = Depends(usuario_actual), db=Depends(get_db)):
    mi_semestre(db, u, d.semestre_id)
    return guardar(db, Materia(user_id=u.id, **d.model_dump()))

@router.put("/materias/{id}")
def editar_materia(id: int, d: MateriaIn, u: User = Depends(usuario_actual), db=Depends(get_db)):
    m = mia(db, u, id)
    if not m.classroom_id:  # el nombre de una materia de Classroom no se cambia
        m.nombre = d.nombre
    m.modo = d.modo
    if "meta" in d.model_fields_set:
        m.meta = d.meta
    for k in ("piso", "redondeo", "asistencia", "asistencia_min", "mejora", "recup_max", "auto_min"):
        if k in d.model_fields_set:
            setattr(m, k, getattr(d, k))
    if d.tope:
        m.tope = d.tope
    if d.color:
        m.color = d.color
    if d.semestre_id:  # mover a otro semestre
        m.semestre_id = mi_semestre(db, u, d.semestre_id).id
    return guardar(db, m)

@router.delete("/materias/{id}")
def borrar_materia(id: int, u: User = Depends(usuario_actual), db=Depends(get_db)):
    m = mia(db, u, id)
    db.execute(delete(Tarea).where(Tarea.materia_id == id))
    db.execute(delete(Categoria).where(Categoria.materia_id == id))
    if m.classroom_id:
        db.merge(MateriaBorrada(user_id=u.id, classroom_id=m.classroom_id, nombre=m.nombre, nunca=False))
    db.delete(m)
    db.commit()
    return {"ok": True}
