"""Tablas de materias, categorías y tareas."""
from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from nucleo.db import Base

class Semestre(Base):
    __tablename__ = "semestres"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    nombre: Mapped[str]

class Materia(Base):
    __tablename__ = "materias"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    nombre: Mapped[str]
    modo: Mapped[str] = mapped_column(default="puntos")  # "puntos" o "igual"
    classroom_id: Mapped[str | None]
    semestre_id: Mapped[int | None]

class Categoria(Base):
    __tablename__ = "categorias"
    id: Mapped[int] = mapped_column(primary_key=True)
    materia_id: Mapped[int] = mapped_column(ForeignKey("materias.id"), index=True)
    nombre: Mapped[str]
    porcentaje: Mapped[float]

class Tarea(Base):
    __tablename__ = "tareas"
    id: Mapped[int] = mapped_column(primary_key=True)
    materia_id: Mapped[int] = mapped_column(ForeignKey("materias.id"), index=True)
    categoria_id: Mapped[int | None] = mapped_column(ForeignKey("categorias.id"))
    titulo: Mapped[str]
    puntos_max: Mapped[float]
    calificacion: Mapped[float | None]  # real
    esperada: Mapped[float | None]      # lo que crees sacar
    fecha: Mapped[str | None]
    externo_id: Mapped[str | None]
    entregada: Mapped[bool | None]
    tarde: Mapped[bool | None]
    enlace: Mapped[str | None]
