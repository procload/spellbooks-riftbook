"""Run Spotify Basic Pitch's ONNX network on the isolated guitar channels."""
import argparse, importlib.util
from pathlib import Path
import numpy as np
import onnxruntime as ort
from scipy.signal import resample_poly

def predict(folder):
    loc=Path(importlib.util.find_spec('basic_pitch').origin).parent/'saved_models/icassp_2022/nmp.onnx'
    cfg=ort.SessionOptions()
    cfg.intra_op_num_threads=2
    model=ort.InferenceSession(str(loc),cfg,providers=['CPUExecutionProvider'])
    # Keep the middle 128 predictions. One 256-sample stride per frame
    # avoids rounding a 2-second window to 172 frames and accumulating drift.
    hop=256
    def infer(x):
        pad=22*hop
        v=np.pad(x,(pad,43844))
        parts=[]
        for j in range(0,len(x),128*hop):
            y=model.run(['StatefulPartitionedCall:'+str(i) for i in [1,2,0]],{model.get_inputs()[0].name:v[None,j:j+43844,None]})
            parts.append(np.concatenate(y,axis=2)[0,22:150])
        return np.vstack(parts)[:len(x)//hop]
    y=resample_poly(np.load(folder/'guitar.npy'),1,2,axis=1)
    y=y/(np.max(np.abs(y))+1e-6)*.92
    for name,x in zip(['mid','left','right'],[y.mean(0),y[0],y[1]]):
        print('Pitch model',folder,name,flush=True)
        rows=infer(x)
        np.savez_compressed(folder/(name+'.npz'),notes=rows[:,:88],onsets=rows[:,88:176],
                            contour=rows[:,176:],time=np.arange(len(rows))*hop/22050.)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('stems',type=Path)
    predict(p.parse_args().stems)
