"""Optional offline extraction. Run only on your own authorized performance audio."""
import argparse, hashlib, subprocess
from fractions import Fraction
from pathlib import Path
import numpy as np
import torch
from demucs.apply import apply_model
from demucs.htdemucs import HTDemucs

def extract(path,weights,seconds,output):
    if hashlib.sha256(weights.read_bytes()).hexdigest() != '34c22ccb381c6f9fdbf324f04e1e2fe21aaaf293f5ded163a162697ff9a02ddd':
        raise ValueError('Expected the original htdemucs_6s checkpoint')
    with torch.serialization.safe_globals([HTDemucs,Fraction]):
        ckpt=torch.load(weights,map_location='cpu',weights_only=True)
    net=HTDemucs(*ckpt['args'],**ckpt['kwargs'])
    net.load_state_dict(ckpt['state'])
    net.eval()
    mix=subprocess.check_output(['ffmpeg','-nostdin','-v','error','-protocol_whitelist','file,pipe','-i',str(path.resolve()),'-t',str(seconds),'-ac','2','-ar','44100','-f','f32le','-'])
    x=torch.from_numpy(np.frombuffer(mix,dtype='<f4').reshape(-1,2).T.copy())
    # Correct strongly anti-correlated channels before averaging.
    if torch.corrcoef(x)[0,1] < -.3:
        x[1].neg_()
    mono=x.mean(0)
    mu,sd=mono.mean(),mono.std()
    print('Extracting',net.sources,'from',path,flush=True)
    with torch.inference_mode():
        pred=apply_model(net, ((x-mu)/sd)[None], shifts=0, split=True, overlap=.35,progress=True)[0]*sd+mu
    output.mkdir(exist_ok=True)
    for stem,wave in zip(net.sources,pred):
        np.save(output/(stem+'.npy'),wave.numpy())

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('audio',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--weights',type=Path,default=Path('models/5c90dfd2-34c22ccb.th'))
    p.add_argument('--seconds',type=float,default=315)
    args=p.parse_args()
    extract(args.audio,args.weights,args.seconds,args.output)
