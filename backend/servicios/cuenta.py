"""Borrar una cuenta con todo lo suyo."""
from sqlalchemy import delete, select
from modelos.academico import (Cambio, Categoria, EventoSync, Materia, MateriaBorrada,
                               Semestre, Tarea, TareaGoogle)
from modelos.usuario import CalendarioApp, GoogleCuenta

def borrar_datos(db, u):
    materias = select(Materia.id).where(Materia.user_id == u.id)
    tareas = select(Tarea.id).where(Tarea.materia_id.in_(materias))
    for m in (Cambio, EventoSync, TareaGoogle):
        db.execute(delete(m).where(m.tarea_id.in_(tareas)))
    for m in (Tarea, Categoria):  # tareas primero: apuntan a categorías
        db.execute(delete(m).where(m.materia_id.in_(materias)))
    for m in (Materia, Semestre, MateriaBorrada, CalendarioApp, GoogleCuenta):
        db.execute(delete(m).where(m.user_id == u.id))
    db.delete(u)
    db.commit()
