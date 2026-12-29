"""Cambios de Classroom por revisar."""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from modelos.academico import Cambio, Materia, Tarea
from modelos.usuario import User
from nucleo.db import get_db
from servicios.consultas import hija
from servicios.sesion import usuario_actual

router = APIRouter(prefix="/api/cambios")

@router.get("")
def pendientes(u: User = Depends(usuario_actual), db=Depends(get_db)):
    filas = db.execute(select(Cambio, Tarea, Materia)
                       .join(Tarea, Tarea.id == Cambio.tarea_id)
                       .join(Materia, Materia.id == Tarea.materia_id)
                       .where(Materia.user_id == u.id))
    return [{"id": t.id, "titulo": t.titulo, "fecha": t.fecha, "texto": c.texto,
             "materia": m.nombre, "semestre_id": m.semestre_id} for c, t, m in filas]

@router.delete("/{tarea_id}")
def revisado(tarea_id: int, u: User = Depends(usuario_actual), db=Depends(get_db)):
    hija(db, u, Tarea, tarea_id)
    cambio = db.get(Cambio, tarea_id)
    if cambio:
        db.delete(cambio)
        db.commit()
    return {"ok": True}
