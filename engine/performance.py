from lead import find_line, positions

def filter_line(data):
    # Close consecutive detections are usually two frames of a slide.
    # Keep the stronger attack and remove short octave drops in high runs.
    out=[]
    for i,row in enumerate(data):
        t,k,end,p,s=row
        if end-t<.05 or p<.30:continue
        if i and i<len(data)-1:
            prev,nxt=data[i-1],data[i+1]
            if k+10<min(prev[1],nxt[1]) and end-t<.45:continue
        if out and t-out[-1][0]<.086:
            if p+.15*s<out[-1][3]+.15*out[-1][4]:continue
            out.pop()
        out.append(row)
    return out

if __name__=='__main__':
    import json, argparse
    from pathlib import Path
    import numpy as np
    ap=argparse.ArgumentParser()
    ap.add_argument('folder',type=Path)
    ap.add_argument('output',type=Path)
    ap.add_argument('--start',type=float,required=True)
    ap.add_argument('--end',type=float,required=True)
    args=ap.parse_args()
    length=np.load(args.folder/'guitar.npy',mmap_mode='r').shape[1]/44100
    start,end=max(.05,args.start),min(args.end,length-.05)
    if end-start<.25 or end-start>120:
        ap.error('Choose a phrase between 0.25 and 120 seconds in the separated audio')
    events=filter_line(find_line(args.folder,start,end))
    if not events:ap.error('No clear attacks found')
    notes=[]
    for i,((t,k,stop,p,s),(string,fret)) in enumerate(zip(events,positions(events))):
        if i+1<len(events):stop=min(stop,events[i+1][0])
        notes.append([t,string,fret,'check' if p<.48 or s<.5 else '',None,stop])
    with args.output.open('x') as f:json.dump(notes,f,indent=2)
