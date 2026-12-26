"""
El relámpago de ayer · Interfase Studio
Resume un día de relámpagos (de medianoche a medianoche, hora de Colombia) en una edición.
"""
import json
import math
from collections import Counter
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
HORA_MS, CO = 3_600_000, 5 * 3_600_000      # Colombia es UTC-5 todo el año
CELDA = 0.25                                # grados, para la trama del mapa


def leer_json(p):
    return json.loads((RAIZ / "web" / p).read_text(encoding="utf-8"))


def dentro(la, lo, anillos):
    c = False
    for r in anillos:
        for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]):
            if (y1 > la) != (y2 > la) and lo < (x2 - x1) * (la - y1) / (y2 - y1) + x1:
                c = not c
    return c


def km(a, b, c, d):
    return math.hypot(a - c, (b - d) * math.cos(math.radians((a + c) / 2))) * 111.2


def momento(h):
    return "madrugada" if h < 6 else "mañana" if h < 12 else "tarde" if h < 18 else "noche"


def titular(total, dep, h):
    """Titular armado con reglas fijas: solo dice lo que muestran los datos."""
    if total == 0:
        return "Ni un solo relámpago"
    if total < 150:
        return "Colombia, casi en calma"
    m, (d1, n1) = momento(h), dep[0]
    if n1 / total >= .3:
        return {"madrugada": f"{d1} no durmió", "mañana": f"{d1} amaneció con tormenta",
                "tarde": f"Tarde de truenos en {d1}", "noche": f"{d1} encendió la noche"}[m]
    if sum(n > 0 for _, n in dep) >= 22:
        return "Tormentas por todo el mapa"
    y = "e" if dep[1][0].lower().startswith("i") else "y"
    return f"{d1} {y} {dep[1][0]} se repartieron la {m}"


def resumir(f, t0, t1, archivos, fallos, franjas=24):
    """f: [(t_ms, lat, lon, km, en_colombia), ...]"""
    D = leer_json("ayer/deptos.json")
    L = [x for x in leer_json("lugares.json") if x[4]]
    col = [x for x in f if x[4]]
    dep, mun, cel, fr = Counter({d["n"]: 0 for d in D}), Counter(), Counter(), [0] * franjas
    lugar = {}
    for t, la, lo, ext, _ in col:
        c = (round(la, 1), round(lo, 1))
        if c not in lugar:
            m = min(L, key=lambda l: km(la, lo, l[2], l[3]))
            # sobre un borde, donde el dibujo de los departamentos no alcanza, vale el municipio más cercano
            lugar[c] = (next((d["n"] for d in D if dentro(la, lo, d["r"])), m[1]), (m[0], m[1]))
        d, m = lugar[c]
        dep[d] += 1
        mun[m] += 1
        cel[math.floor(la / CELDA), math.floor(lo / CELDA)] += 1
        fr[min(franjas - 1, int((t - t0) * franjas / (t1 - t0)))] += 1
    rk = sorted(dep.items(), key=lambda x: (-x[1], x[0]))
    p = max(range(franjas), key=lambda i: fr[i])
    hp = int(((t0 + p * (t1 - t0) / franjas - CO) / HORA_MS) % 24)
    r = {"desde": t0, "hasta": t1, "total": len(col), "todos": len(f), "titular": titular(len(col), rk, hp), "pico": p,
         "franjas": fr, "deptos": [[a, b] for a, b in rk], "celda": CELDA, "celdas": [[a, b, n] for (a, b), n in sorted(cel.items())],
         "archivos": archivos, "fallos": fallos}
    if col:
        (m, d), n = mun.most_common(1)[0]
        r["municipio"] = [m, d, n]
        x = max(col, key=lambda x: x[3])
        m = min(L, key=lambda l: km(x[1], x[2], l[2], l[3]))
        r["largo"] = {"km": x[3], "t": x[0], "lugar": [m[0], m[1]]}
    return r


# ---------- bajar el día completo ----------
def bajar_dia(ini):
    """Va hora por hora para no llenar la memoria. Devuelve (destellos, archivos, fallos)."""
    from concurrent.futures import ThreadPoolExecutor
    from datetime import timedelta
    from functools import lru_cache
    import actualizar as A
    anillos = A.cargar_colombia()
    es_col = lru_cache(None)(lambda y, x: A.en_colombia(y / 100, x / 100, anillos))
    f, n, fallos = [], 0, 0
    t0, t1 = int(ini.timestamp() * 1000), int((ini + timedelta(days=1)).timestamp() * 1000)
    for h in range(24):
        claves = sorted(A.listar(ini + timedelta(hours=h)))
        n += len(claves)
        with ThreadPoolExecutor(12) as pool:
            crudos = list(pool.map(A.bajar, claves))
        for k, d in zip(claves, crudos):
            if d is None:
                fallos += 1
                continue
            try:
                for t, la, lo, _, ev in A.leer(d):
                    if t0 <= t < t1 and ev:
                        f.append((t, la, lo, A.extension(ev), int(es_col(round(la * 100), round(lo * 100)))))
            except Exception as x:
                fallos += 1
                print("aviso:", k.split("/")[-1], repr(x))
        print(f"hora {h:2d}: {len(claves)} archivos, {len(f)} destellos acumulados", flush=True)
    return f, n, fallos


def main():
    import re
    import sys
    from datetime import datetime, timedelta, timezone
    sal = Path(sys.argv[1])
    pedida = sys.argv[2] if len(sys.argv) > 2 else ""
    if pedida and not re.fullmatch(r"\d{4}-\d\d-\d\d", pedida):
        sys.exit("La fecha debe ser AAAA-MM-DD.")
    ayer = (datetime.now(timezone.utc) - timedelta(hours=5, days=1)).strftime("%Y-%m-%d")
    dia = pedida or ayer
    if dia > ayer:
        sys.exit("Ese día todavía no termina.")
    ed = sal / "ediciones" / f"{dia}.json"
    if ed.exists() and not pedida:
        print("La edición de", dia, "ya existe.")
        return
    ini = datetime.strptime(dia, "%Y-%m-%d").replace(tzinfo=timezone.utc) + timedelta(hours=5)
    f, n, fallos = bajar_dia(ini)
    if n - fallos < 3900:                   # de 4320 posibles en un día
        sys.exit(f"Solo {n - fallos} archivos buenos: no se publica una edición incompleta.")
    t0 = int(ini.timestamp() * 1000)
    r = resumir(f, t0, t0 + 24 * HORA_MS, n, fallos)
    ed.parent.mkdir(parents=True, exist_ok=True)
    ed.write_text(json.dumps(r, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    todas = sorted((p.stem for p in ed.parent.glob("*.json")), reverse=True)
    ind = [[d, *(lambda e: (e["titular"], e["total"]))(json.loads((ed.parent / f"{d}.json").read_text(encoding="utf-8")))] for d in todas[:60]]
    (sal / "indice.json").write_text(json.dumps(ind, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(dia, "|", r["titular"], "|", r["total"], "en Colombia de", r["todos"])


if __name__ == "__main__":
    main()
