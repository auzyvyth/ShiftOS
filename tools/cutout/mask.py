"""Step 1: make a cut-out mask with BiRefNet (MIT licence).

Usage:  python3 -I mask.py --model <birefnet.onnx> --out <mask_dir> photo.png [photo2.png ...]

Run ONE photo per process when the machine is small: the model needs ~6-8 GB of RAM
and a 4-photo run was killed for lack of memory. The shell loop in README.md does that.
The mask is saved at the photo's own size, same file name, as an 8-bit PNG.
"""
import argparse, os
import numpy as np
import onnxruntime as ort
from PIL import Image

MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)


def session(model):
    so = ort.SessionOptions()
    so.intra_op_num_threads = 4
    so.enable_cpu_mem_arena = False          # without these three the run gets OOM-killed
    so.enable_mem_pattern = False
    so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_BASIC
    return ort.InferenceSession(model, so, providers=['CPUExecutionProvider'])


def run(sess, im):
    x = (np.asarray(im.resize((1024, 1024), Image.BICUBIC)).astype(np.float32) / 255 - MEAN) / STD
    y = sess.run(None, {sess.get_inputs()[0].name: x.transpose(2, 0, 1)[None]})[0].squeeze()
    return 1 / (1 + np.exp(-y))              # the model returns logits


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model', required=True)
    ap.add_argument('--out', required=True)
    ap.add_argument('photos', nargs='+')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    sess = session(a.model)
    for path in a.photos:
        im = Image.open(path).convert('RGB')
        # average with a mirrored run: steadier edges, costs one extra pass
        m = (run(sess, im) + run(sess, im.transpose(Image.FLIP_LEFT_RIGHT))[:, ::-1]) / 2
        out = os.path.join(a.out, os.path.splitext(os.path.basename(path))[0] + '.png')
        Image.fromarray((m * 255).astype(np.uint8)).resize(im.size, Image.LANCZOS).save(out)
        print('mask', out, flush=True)


if __name__ == '__main__':
    main()
