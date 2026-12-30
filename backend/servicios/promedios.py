"""Cálculo de calificaciones."""
import json
import math
from modelos.academico import Categoria, Tarea
from servicios.consultas import fila, lista

def promedios(materia, cats, tareas, activas=frozenset(), escala=10, efectos=True):
    """Escala 0-100 (puede pasar de 100 si la materia tiene tope mayor).
    real: solo lo calificado. esperado: calificado + lo que crees sacar (si no pones nada, vale 0).
    maximo: sacando 100 en lo pendiente. asegurado: lo pendiente vale 0.
    Las categorías pueden tener subcategorías y hay actividades de puntos extra."""
    tope = materia.tope or 100
    por_id = {c.id: c for c in cats}
    # una regla apagada se ignora, pero sus datos se conservan
    regla = lambda k, o, campo: getattr(o, campo, None) if k in activas else None
    normales = [t for t in tareas if t.extra_puntos is None and regla("estados", t, "estado") != "exenta"]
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

    def calcular(base_nota, normalizar=True, detalle=None):
        def nota(t):  # ausente sin calificación = 0; pendiente nunca es 0
            if t.calificacion is None and regla("estados", t, "estado") == "ausente":
                return 0
            return base_nota(t)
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
                    bono = ganados(lambda x: x.extra_categoria_id == h.id) / 100
                    res.append((valor + bono, h.porcentaje))
                    if detalle is not None:
                        detalle["categorias"][h.id] = (valor + bono) * 100
            libre = 100 - sum(c.porcentaje for c in hijas(cid))
            items = [(nota(t), t, ganados(lambda x: x.extra_tarea_id == t.id))
                     for t in normales if efectiva(t.categoria_id) == cid and t.puntos_max > 0]
            items = [(n + e, t) for n, t, e in items if n is not None]
            c = por_id.get(cid)
            mejores, quitar = regla("seleccion", c, "mejores"), regla("seleccion", c, "quitar")
            if mejores or quitar:
                items.sort(key=lambda i: -i[0] / i[1].puntos_max)
                n = min(mejores or len(items), max(len(items) - (quitar or 0), 1))
                if detalle is not None:
                    detalle["descartadas"] += [t.titulo for _, t in items[n:]]
                items = items[:n]
            if items and libre > 0.001:
                if any(regla("pesos", t, "peso") is not None for _, t in items):
                    w = [1 if t.peso is None else t.peso for _, t in items]
                elif materia.modo == "igual":
                    w = [1] * len(items)
                else:
                    w = [t.puntos_max for _, t in items]
                if sum(w) > 0:
                    res.append((sum(p * n / t.puntos_max for p, (n, t) in zip(w, items)) / sum(w), libre))
            return res

        datos = partes(None)
        if not datos:
            return None
        base = sum(p for _, p in datos) if normalizar else total
        # si los porcentajes suman más de 100 (ej. 110), se puede pasar de 100
        final = 100 * sum(v * p for v, p in datos) / base * max(1, total / 100)
        final += ganados(lambda x: x.extra_tarea_id is None and x.extra_categoria_id is None)
        final = max(0, min(final, tope))
        if "limites" in activas:
            final = max(final, getattr(materia, "piso", None) or 0)
            if (red := getattr(materia, "redondeo", None)) is not None:
                paso = 100 / escala / (10 if red else 1)
                final = math.floor(final / paso + 0.5 + 1e-9) * paso
        if detalle is not None:
            suma = sum(p for _, p in datos)
            detalle["partes"] = [(suma, total)]
        return round(final, 2)

    pendiente = lambda v: lambda t: t.calificacion if t.calificacion is not None else v(t)
    info = {"categorias": {}, "descartadas": []}
    real = calcular(lambda t: t.calificacion, detalle=info)
    res = {"real": real,
           "esperado": calcular(pendiente(lambda t: t.esperada or 0)),  # sin esperada = 0
           "maximo": calcular(pendiente(lambda t: t.puntos_max)),
           "minimo": calcular(pendiente(lambda t: 0)),
           "asegurado": calcular(pendiente(lambda t: 0), normalizar=False),
           "tareas_que_no_cuentan": sum(efectiva(t.categoria_id) is None for t in normales) if resto <= 0.001 else 0}
    if not efectos:
        return res

    # fracción que hace falta en lo pendiente para la meta (búsqueda binaria: sirve con cualquier regla)
    res["necesita"] = None
    meta = getattr(materia, "meta", None)
    lleva = lambda x: calcular(pendiente(lambda t: x * t.puntos_max))
    if meta is not None and res["maximo"] is not None and any(t.calificacion is None for t in normales):
        g = meta * 10 - 1e-6
        if (lleva(0) or 0) >= g:
            res["necesita"] = 0
        elif lleva(1) < g:
            res["necesita"] = -1
        else:
            a, b = 0, 1
            for _ in range(20):
                medio = (a + b) / 2
                a, b = (a, medio) if lleva(medio) >= g else (medio, b)
            res["necesita"] = b

    bajan = []
    for t in normales:
        if real is not None and t.calificacion is not None and t.calificacion < t.puntos_max:
            sube = calcular(lambda x: x.puntos_max if x.id == t.id else x.calificacion) - real
            if sube > 0.1:
                bajan.append({"id": t.id, "pierde": sube})
    res["bajan"] = sorted(bajan, key=lambda b: -b["pierde"])[:5]

    # desglose y cuánto mueve cada regla
    res["desglose"] = [{"nombre": c.nombre, "valor": round(info["categorias"][c.id], 2), "peso": c.porcentaje}
                       for c in cats if c.id in info["categorias"]]
    res["descartadas"] = info["descartadas"]
    res["efectos"] = {}
    for k in activas & {"estados", "pesos", "seleccion", "limites"}:
        sin = promedios(materia, cats, tareas, activas - {k}, escala, False)["real"]
        if real is not None and sin is not None and abs(real - sin) >= 0.01:
            res["efectos"][k] = round(real - sin, 2)
    res["requisitos"] = []
    if "requisitos" in activas:
        revisar = [(t.titulo, t.minimo, None if t.calificacion is None or not t.puntos_max else 100 * t.calificacion / t.puntos_max)
                   for t in normales if getattr(t, "minimo", None)]
        revisar += [(c.nombre, c.minimo, info["categorias"].get(c.id)) for c in cats if getattr(c, "minimo", None)]
        res["requisitos"] = [{"nombre": n, "minimo": m, "cumple": None if v is None else v >= m - 1e-9} for n, m, v in revisar]
    return res

def detalle(db, m, u):
    cats, tareas = lista(db, Categoria, m.id), lista(db, Tarea, m.id)
    return {**fila(m), "categorias": [fila(c) for c in cats],
            "tareas": [fila(t) for t in tareas], "promedios": promedios(m, cats, tareas, set(json.loads(u.funciones or "{}").get("activas", [])), u.escala or 10)}
