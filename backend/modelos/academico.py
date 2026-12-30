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
    color: Mapped[str | None]
    meta: Mapped[float | None]
    asistencia: Mapped[float | None]
    asistencia_min: Mapped[float | None]
    mejora: Mapped[float | None]      # puntos (sobre 100) si mejoraste
    recup_max: Mapped[float | None]   # tope % de una recuperación
    auto_min: Mapped[float | None]    # calificación mínima automática %
    piso: Mapped[float | None]
    redondeo: Mapped[int | None]  # 0 = entero, 1 = un decimal
    tope: Mapped[float | None]  # calificación máxima en % (110, etc.)

class MateriaBorrada(Base):
    """Materia de Classroom que borraste (solo el nombre, sin actividades)."""
    __tablename__ = "materias_borradas"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    classroom_id: Mapped[str] = mapped_column(primary_key=True)
    nombre: Mapped[str]
    nunca: Mapped[bool] = mapped_column(default=False)

class Categoria(Base):
    __tablename__ = "categorias"
    id: Mapped[int] = mapped_column(primary_key=True)
    materia_id: Mapped[int] = mapped_column(ForeignKey("materias.id"), index=True)
    nombre: Mapped[str]
    porcentaje: Mapped[float]
    tiempo: Mapped[str | None]   # "recientes" o "antiguas" pesan más
    opcional: Mapped[bool | None]
    quitar: Mapped[int | None]   # descarta las N peores
    mejores: Mapped[int | None]  # solo cuentan las N mejores
    minimo: Mapped[float | None]
    padre_id: Mapped[int | None]  # subcategoría: % dentro de la de arriba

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
    # Actividad especial (puntos extra): sin destino = a toda la materia
    recuperacion: Mapped[float | None]
    sustituye: Mapped[bool | None]  # examen final que reemplaza tu peor nota
    estado: Mapped[str | None]
    peso: Mapped[float | None]
    minimo: Mapped[float | None]
    extra_puntos: Mapped[float | None]
    extra_tarea_id: Mapped[int | None]
    extra_categoria_id: Mapped[int | None]
    ignorada: Mapped[bool | None]  # ya no aparece en pendientes

class EventoSync(Base):
    """Cómo quedó cada evento la última vez: así se sabe quién lo cambió."""
    __tablename__ = "eventos_sync"
    tarea_id: Mapped[int] = mapped_column(primary_key=True)
    calendar_id: Mapped[str]
    evento_id: Mapped[str]
    inicio: Mapped[str]
    titulo: Mapped[str]
    huella: Mapped[str]
    quitado: Mapped[bool] = mapped_column(default=False)  # lo borraste en Google

class TareaGoogle(Base):
    """Último estado visto de una tarea de Google, para aplicar solo lo que cambie."""
    __tablename__ = "tareas_google"
    tarea_id: Mapped[int] = mapped_column(primary_key=True)
    titulo: Mapped[str]
    fecha: Mapped[str | None]
    completada: Mapped[bool]

class Cambio(Base):
    """Algo nuevo o distinto que llegó de Classroom y falta revisar."""
    __tablename__ = "cambios"
    tarea_id: Mapped[int] = mapped_column(primary_key=True)
    texto: Mapped[str]
