"""Makes models/person.onnx from U2-Net's human segmentation model by storing its weights as int8.

    python3 -m pip install onnx numpy
    python3 scripts/shrink-cutout-model.py u2net_human_seg.onnx models/person.onnx

Only the stored weights shrink (176 MB to 44 MB). The sums are still done in floating point.
"""

import sys

import numpy as np
import onnx
from onnx import helper, numpy_helper

source, target = sys.argv[1:]
model = onnx.version_converter.convert_version(onnx.load(source), 13)
graph = model.graph
kept, unpack = [], []
for tensor in graph.initializer:
    weights = numpy_helper.to_array(tensor)
    if weights.dtype != np.float32 or weights.size <= 256:
        kept.append(tensor)
        continue
    name = tensor.name
    rows = weights.reshape(weights.shape[0], -1)
    scale = np.maximum(np.abs(rows).max(1) / 127, 1e-9).astype(np.float32)
    small = np.clip(np.round(rows / scale[:, None]), -127, 127).astype(np.int8)
    kept += [
        numpy_helper.from_array(small.reshape(weights.shape), f"{name}_q"),
        numpy_helper.from_array(scale, f"{name}_s"),
        numpy_helper.from_array(np.zeros(len(scale), np.int8), f"{name}_z"),
    ]
    parts = [f"{name}_q", f"{name}_s", f"{name}_z"]
    unpack.append(helper.make_node("DequantizeLinear", parts, [name], axis=0))

weights_by_name = {t.name for t in graph.initializer}
nodes = unpack + list(graph.node)
inputs = [i for i in graph.input if i.name not in weights_by_name]
for field, values in (("initializer", kept), ("node", nodes), ("input", inputs), ("value_info", [])):
    graph.ClearField(field)
    getattr(graph, field).extend(values)
del graph.output[1:]  # Only the finished mask is used.
onnx.save(model, target)
