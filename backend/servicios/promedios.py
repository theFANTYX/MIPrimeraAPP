"""Cálculo de calificaciones."""
from modelos.academico import Categoria, Tarea
from servicios.consultas import fila, lista

def promedios(materia, cats, tareas):
    """Escala 0-100 (puede pasar de 100 si la materia tiene tope mayor).
    real: solo lo calificado. esperado: calificado + lo que crees sacar (si no pones nada, vale 0).
    maximo: sacando 100 en lo pendiente. asegurado: lo pendiente vale 0.
    Las categorías pueden tener subcategorías y hay actividades de puntos extra."""
    tope = materia.tope or 100
    por_id = {c.id: c for c in cats}
    normales = [t for t in tareas if t.extra_puntos is None]
    extras = [t for t in tareas if t.extra_puntos is not None]

    def efectiva(cid):
        """Categoría donde de verdad cuenta: la primera con peso en toda su cadena."""
        cadena, c = [], por_id.get(cid)
        while c:
            cadena.append(c)
            c = por_id.get(c.padre_id)
        ok = None
        for c in reversed(cadena):
            if c.porcentaje <= 0:
                break
            ok = c.id
        return ok

    hijas = lambda cid: [c for c in cats if c.padre_id == cid and c.porcentaje > 0]
    resto = 100 - sum(c.porcentaje for c in hijas(None))
    total = sum(c.porcentaje for c in hijas(None)) + max(resto, 0)

    def calcular(nota, normalizar=True):
        def ganados(destino):  # puntos extra, proporcionales a lo que sacaste en la especial
            return sum(x.extra_puntos * (nota(x) or 0) / x.puntos_max if x.puntos_max > 0 else x.extra_puntos
                       for x in extras if destino(x))

        def partes(cid):
            """(valor de 0 a 1, peso) de lo que ya tiene datos dentro de una categoría."""
            res = []
            for h in hijas(cid):
                sub = partes(h.id)
                if sub:
                    valor = sum(v * p for v, p in sub) / sum(p for _, p in sub)
                    res.append((valor + ganados(lambda x: x.extra_categoria_id == h.id) / 100, h.porcentaje))
            libre = 100 - sum(c.porcentaje for c in hijas(cid))
            pares = [(nota(t), t.puntos_max, ganados(lambda x: x.extra_tarea_id == t.id))
                     for t in normales if efectiva(t.categoria_id) == cid and t.puntos_max > 0]
            pares = [(n + e, m) for n, m, e in pares if n is not None]
            if pares and libre > 0.001:
                if materia.modo == "igual":
                    valor = sum(n / m for n, m in pares) / len(pares)
                else:
                    valor = sum(n for n, _ in pares) / sum(m for _, m in pares)
                res.append((valor, libre))
            return res

        datos = partes(None)
        if not datos:
            return None
        base = sum(p for _, p in datos) if normalizar else total
        # si los porcentajes suman más de 100 (ej. 110), se puede pasar de 100
        final = 100 * sum(v * p for v, p in datos) / base * max(1, total / 100)
        final += ganados(lambda x: x.extra_tarea_id is None and x.extra_categoria_id is None)
        return round(min(final, tope), 2)

    pendiente = lambda v: lambda t: t.calificacion if t.calificacion is not None else v(t)
    real = calcular(lambda t: t.calificacion)
    bajan = []  # cuánto subiría el promedio con esa actividad perfecta
    for t in normales:
        if real is not None and t.calificacion is not None and t.calificacion < t.puntos_max:
            sube = calcular(lambda x: x.puntos_max if x.id == t.id else x.calificacion) - real
            if sube > 0.1:
                bajan.append({"id": t.id, "pierde": sube})
    return {"real": real,
            "esperado": calcular(pendiente(lambda t: t.esperada or 0)),  # sin esperada = 0
            "maximo": calcular(pendiente(lambda t: t.puntos_max)),
            "minimo": calcular(pendiente(lambda t: 0)),  # para calcular tu meta
            "asegurado": calcular(pendiente(lambda t: 0), normalizar=False),
            "bajan": sorted(bajan, key=lambda b: -b["pierde"])[:5],
            "tareas_que_no_cuentan": sum(efectiva(t.categoria_id) is None for t in normales) if resto <= 0.001 else 0}

def detalle(db, m):
    cats, tareas = lista(db, Categoria, m.id), lista(db, Tarea, m.id)
    return {**fila(m), "categorias": [fila(c) for c in cats],
            "tareas": [fila(t) for t in tareas], "promedios": promedios(m, cats, tareas)}
