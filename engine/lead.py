"""Extract a monophonic lead candidate from the separated guitars.

The result is a performance-specific estimate. Two guitars can play a
unison, and a pitch cannot identify which string the player chose.
"""
from pathlib import Path
import argparse, json
import numpy as np
from scipy import ndimage as nd, signal
MIDI=np.arange(51,81)
HZ=440*2**((MIDI-69+.0)/12.)
OPEN=[64,59,55,50,45,40]

def network(folder):
    files=[np.load(folder/(name+'.npz')) for name in ('mid','left','right')]
    p,o=[np.mean([m[key][:,MIDI-21] for m in files],axis=0) for key in ('notes','onsets')]
    return files[0]['time'],p,o

def evidence(x,t0,t1):
    # Harmonic evidence in the guitar stem, weighted toward coherent
    # centre-panned higher partials. Keep attack precision at 10 ms.
    times=np.arange(t0,t1,.01)
    index=np.rint(HZ[:,None]*np.arange(1,8)[None,:]*8192/44100).astype(int)
    energies=[]
    for first in range(0,len(times),80):
        sel=np.rint(times[first:first+80]*44100).astype(int)
        window=x[:,sel[:,None]+np.arange(-2048,2048)]*np.hanning(4096)
        spec=np.abs(np.fft.rfft(window,n=8192,axis=-1))
        h=np.maximum.reduce([spec[:,:,np.rint(index*r).astype(int)] for r in [.988,1.,1.012]])
        energies.append((np.minimum(*h)*.75+h.mean(axis=0)*.25))
    h=np.concatenate(energies)
    a,b,c,d,e,f,g=np.moveaxis(h**.7,-1,0)
    power=(np.minimum(a*2,b+c)+np.minimum(b*2,a+c+d)+np.minimum(c*2,a+b)
           +.65*np.minimum(a*1.5,d+e+g)+.4*np.minimum(b*1.7,e+f+g))
    strength=(power/np.maximum(1,nd.maximum_filter1d(power.max(axis=1),15)[:,None]))
    return times,power,strength

def find_line(folder,start,end):
    raw=np.load(folder/'guitar.npy',mmap_mode='r')
    t,power,strength=evidence(raw,start,end)
    tm,p,on=network(folder)
    def aligned(y):return np.stack([np.interp(t,tm,a) for a in y.T],axis=1)
    notes,attacks=aligned(p),aligned(on)
    # Relative pitch salience, onset evidence and the signal itself.
    emission=notes*.94+strength*.76+attacks*.14
    emission[:,MIDI<54]-=.16
    emission[:,MIDI>=59]+=.04
    # A dynamic program favours a connected, single-note line over
    # jumps within accompaniment chords. The final state denotes silence.
    pitch=np.r_[MIDI,0];n=len(pitch)
    emissions=np.c_[emission,np.full(len(t),.59)]
    cost=1.45+.053*np.abs(pitch[:,None]-pitch[None,:])
    cost[:,-1]=cost[-1,:]=1.04
    np.fill_diagonal(cost,0)
    score=np.zeros(n);back=np.zeros((len(t),n),int)
    for i,y in enumerate(emissions):
        z=score[:,None]-cost
        back[i]=z.argmax(axis=0)
        score=z.max(axis=0)+y
    path=np.empty(len(t),int)
    j=score.argmax()
    for i in range(len(t)-1,-1,-1):
        path[i]=j;j=back[i,j]
    out=[]
    for sl in np.split(np.arange(len(t)),np.flatnonzero(np.diff(path))+1):
        first,last=sl[0],sl[-1]+1;j=path[first]
        if j==n-1 or len(sl)<5:continue
        # Find the attack on the leading edge of the harmonic energy
        # rather than snapping every transition to a grid of eighth notes.
        energy=nd.gaussian_filter1d(power[:,j],1.1)
        slope=np.gradient(energy)
        a=np.arange(max(0,first-6),min(first+5,last))
        k=a[np.argmax(slope[a]-.04*np.abs(a-first))]
        if slope[k]<.35:k=first
        repeat=[]
        for h in signal.find_peaks(energy[first:last],distance=9,prominence=3)[0]+first:
            if h-k<11 or h>=last-2:continue
            prev=energy[h-10:h]
            m=h-10+prev.argmin()
            if energy[m]<.53*energy[h] and attacks[max(0,m-3):h+1,j].max()>.45 and notes[h,j]>.5:
                edge=m+slope[m:h+1].argmax()
                if edge-(repeat or [k])[-1]>=10:repeat.append(edge)
        for a,b in zip([k]+repeat,repeat+[last]):
            if b<=a:continue
            out.append([round(float(t[a]),3),int(MIDI[j]),round(float(t[b-1]+.01),3),
                        round(float(notes[a:b,j].max()),3),round(float(strength[a:b,j].max()),3)])
    return out

def positions(events):
    # Prefer nearby string and fret choices.
   
    routes={(0,0): (0,[])}
    for i,(time,midi,*_) in enumerate(events):
        home=np.clip(midi-62, 4, 11)
        candidates={}
        for s,base in enumerate(OPEN,1):
            f=midi-base
            if not 2<=f<=16:continue
            def transition(old):
                if not i:return 0
                s0,f0=old
                delta=abs(f-f0);skip=abs(s-s0)
                dt=time-events[i-1][0]
                return (delta*.13+max(0,delta-3)**1.6*.73+skip*.23+
                        max(0,skip-1)*.52)*(1 if dt<.29 else .58)
            v,route=min((score+transition(prev),route) for prev,(score,route) in routes.items())
            candidates[s,f]=(v+.12*abs(f-home)+.06*(s-1),route+[(s,f)])
        routes=candidates
    return min(routes.values())[1]
