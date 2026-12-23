# person.onnx

Finds the person in a photo, so `src/lib/cutout.ts` can cut them out for their sprite. It only marks
which pixels are a person. It can't tell who anyone is.

It's U²-Net's human segmentation model (https://github.com/xuebinqin/U-2-Net, Apache License 2.0), from
the `u2net_human_seg.onnx` that the rembg project publishes
(https://github.com/danielgatis/rembg/releases/tag/v0.0.0), changed only by
`scripts/shrink-cutout-model.py` to take a quarter of the space.
