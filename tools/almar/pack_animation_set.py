"""Build the game's Almar.glb from the Blender animation set using the standard library."""
import json
from pathlib import Path
import struct
import sys

target = Path(__file__).resolve().parents[2] / "assets" / "characters"
source = Path(sys.argv[1]).read_bytes()
size = struct.unpack_from("<I", source, 12)[0]
doc = json.loads(source[20:20 + size])
data = source[28 + size:]
nodes = doc["nodes"]
skin = doc["skins"][0]
assert len(skin["joints"]) == 81 and len(doc["animations"]) == 49
views, accessors = doc["bufferViews"], doc["accessors"]
kept = {skin["inverseBindMatrices"]}
for mesh in doc["meshes"]:
    for prim in mesh["primitives"]:
        kept.update(prim["attributes"].values())
        kept.add(prim["indices"])

# Blender exports constant scale and translation tracks on every bone.
# Only drop curves that match the bind transform at every exported key.
for anim in doc["animations"]:
    channels, samplers = [], []
    for ch in anim["channels"]:
        sampler = anim["samplers"][ch["sampler"]]
        node = nodes[ch["target"]["node"]]
        prop = ch["target"]["path"]
        if prop == "scale" or (prop == "translation" and node["name"] != "mixamorig:Hips"):
            a = accessors[sampler["output"]]
            v = views[a["bufferView"]]
            assert a["componentType"] == 5126 and a["type"] == "VEC3" and "byteStride" not in v
            offset = v.get("byteOffset", 0) + a.get("byteOffset", 0)
            rest = node.get(prop, [float(prop == "scale")] * 3)
            for i in range(a["count"]):
                value = struct.unpack_from("<fff", data, offset + i * 12)
                assert max(abs(x - y) for x, y in zip(rest, value)) < 1e-5, (node["name"], prop, rest, value)
            continue
        ch["sampler"] = len(samplers)
        samplers.append(sampler)
        channels.append(ch)
        kept.update((sampler["input"], sampler["output"]))
    assert len(channels) == 82
    anim.update(channels=channels, samplers=samplers)

remap = {old: new for new, old in enumerate(sorted(kept))}
doc["accessors"] = [accessors[k] for k in remap]
skin["inverseBindMatrices"] = remap[skin["inverseBindMatrices"]]
for mesh in doc["meshes"]:
    for prim in mesh["primitives"]:
        prim["indices"] = remap[prim["indices"]]
        prim["attributes"] = {key: remap[n] for key, n in prim["attributes"].items()}
for anim in doc["animations"]:
    for s in anim["samplers"]:
        s.update(input=remap[s["input"]], output=remap[s["output"]])

buf = bytearray()
view_ids = {}
doc["bufferViews"] = []
for obj in doc["accessors"] + doc["images"]:
    old = obj["bufferView"]
    if old not in view_ids:
        view = views[old]
        start = view.get("byteOffset", 0)
        view_ids[old] = len(doc["bufferViews"])
        doc["bufferViews"].append(dict(view, byteOffset=len(buf)))
        buf.extend(data[start:start + view["byteLength"]])
        buf.extend(bytes(-len(buf) % 4))
    obj["bufferView"] = view_ids[old]

doc["buffers"][0]["byteLength"] = len(buf)
header = json.dumps(doc, separators=(",", ":"), ensure_ascii=False).encode()
header += b" " * (-len(header) % 4)
out = struct.pack("<4sIII4s", b"glTF", 2, 28 + len(header) + len(buf), len(header), b"JSON")
out += header + struct.pack("<I4s", len(buf), b"BIN\0") + buf
manifest = target / "manifest.json"
spec = json.loads(manifest.read_text())
spec["Almar"] = dict(file="Almar.glb", height=1.74, minY=0,
    triangles=sum(doc["accessors"][p["indices"]]["count"] // 3 for m in doc["meshes"] for p in m["primitives"]),
    clips=[a["name"] for a in doc["animations"]], bones=[nodes[n]["name"] for n in skin["joints"]],
    bytes=len(out), original=True, animationSet="Almar_Animation_Set.glb")
(target / "Almar.glb").write_bytes(out)
manifest.write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n")
print(f"Almar.glb   {len(source):,} -> {len(out):,} bytes")
