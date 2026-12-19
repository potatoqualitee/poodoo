"""Offline Holy Rosary slab candidates. Run with numpy and opencv-python-headless."""
import json
from pathlib import Path
import cv2 as cv
import numpy as np


def detect(image, east_first=False):
    # Score the contrast across each edge independently. Uniform paths lack ends.
    gray = cv.cvtColor(image, cv.COLOR_BGR2GRAY).astype(np.float32)
    spread = np.ptp(image, axis=2).astype(np.float32)
    surface = gray - 1.6 * spread
    best = np.zeros_like(gray)
    dims = np.zeros((*gray.shape, 2), np.uint8)
    for length in (18, 20, 22, 24, 26):
        for width in (8, 10, 12, 14):
            for w,h in ((length,width),(width,length)):
                edges = []
                for horizontal in (True,False):
                    span = w if horizontal else h
                    size = (span-4,3) if horizontal else (3,span-4)
                    line = cv.blur(surface,size)
                    axis = 0 if horizontal else 1
                    for sign in (-1,1):
                        offset = sign * ((h if horizontal else w)//2)
                        edges.append(np.roll(line,offset-sign*2,axis)-np.roll(line,offset+sign*2,axis))
                low = np.minimum.reduce(edges)
                score = sum(np.clip(edge,-30,65) for edge in edges)/4 + .45*np.minimum(low,25)
                score -= np.maximum(cv.blur(spread,(w-3,h-3))-18,0)*2
                if east_first and h>w:
                    score *= .6
                mask = (score > best) & (sum(edge > 7 for edge in edges) >= 3)
                best[mask] = score[mask]
                dims[mask] = w,h
    peaks = (best >= cv.dilate(best,np.ones((5,7),np.uint8))) & (best>15)
    peaks[:16] = peaks[-16:] = False
    peaks[:,:16] = peaks[:,-16:] = False
    occupied = np.zeros_like(gray)
    result = []
    for y,x in sorted(zip(*np.where(peaks)),key=lambda p:-best[p]):
        w,h = map(int,dims[y,x])
        region = occupied[y-h//2:y+(h+1)//2,x-w//2:x+(w+1)//2]
        if region.mean() > .05:
            continue
        inside = gray[y-h//2+1:y+h//2,x-w//2+1:x+w//2]
        tone = int(np.median(inside))
        if tone < 125 or np.median(spread[y-h//2+1:y+h//2,x-w//2+1:x+w//2]) > 25:
            continue
        # Refine the long axis from parallel edge gradients within a small tilt range.
        patch = surface[y-16:y+17,x-16:x+17]
        if h>w:
            patch = np.rot90(patch)
        a,b = max(w,h)//2,min(w,h)//2
        t = np.arange(-a+2,a-1)
        slopes = []
        for sign in (-1,1):
            offsets = np.arange(-2,3)[:,None]+sign*b
            gradient = sign*(patch[15+offsets,16+t]-patch[17+offsets,16+t])
            weights = np.maximum(gradient,0)
            if np.median(weights.sum(axis=0)) < 30:
                continue
            edge = (weights*offsets).sum(axis=0)/np.maximum(1,weights.sum(axis=0))
            ok = weights.sum(axis=0)>25
            if ok.sum() >= .7*len(t):
                slopes.append(np.polyfit(t[ok],edge[ok],1)[0])
        angle = 0
        if len(slopes)==2 and abs(slopes[0]-slopes[1])<.1:
            angle = round(float(np.clip(np.degrees(np.arctan(np.mean(slopes))),-7,7)),1)
        region[:] = 1
        result.append([int(x),int(y),max(w,h),min(w,h),angle+(90 if h>w else 0),tone,round(float(best[y,x]),1)])
    return result


def self_test():
    sample = np.full((100,130,3),(80,125,85),np.uint8)
    sample[20:31,15:38] = 220
    sample[40:63,70:81] = 170
    sample[:,105:114] = 200
    hits = detect(sample)
    assert len(hits)==2, hits
    for x,y,angle,tone in [(26,25,0,220),(75,51,90,170)]:
        assert any(abs(i-x)<=2 and abs(j-y)<=2 and abs(r-angle)<=6 and g==tone
                   and abs(l-23)<=3 and abs(w-11)<=3 for i,j,l,w,r,g,_ in hits), hits


if __name__ == '__main__':
    self_test()
    detail = json.loads(Path('world/holy-rosary-detail.json').read_text())
    image = cv.imread('review/site8.jpg')
    assert image.shape == (2080,3040,3)
    records = []
    for w,s,e,n in detail['blocks']+detail['sparse']:
        left,top = w*8-16,(990-n)*8-16
        crop = image[top:(990-s)*8+16,left:e*8+16]
        for x,y,l,b,r,g,q in detect(crop, east_first=True):
            x,y = x+left,y+top
            if r > 45:
                q = min(14, q)  # Long paths mimic upright rectangles. Review only.
            if 76*8<x<93*8 and 836*8<990*8-y<846*8:
                continue
            records.append([x/8,990-y/8,l/8,b/8,r,g,q])
    Path('review/slabs.json').write_text(json.dumps(records))
    print(len(records),sum(p[-1]>=32 for p in records))
