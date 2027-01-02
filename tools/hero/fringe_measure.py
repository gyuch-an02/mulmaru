"""Length and cover of the fringe, drawing against model, in the frame of the drawing's front cell.
python fringe_measure.py render.png(640 cells: with hair, without, per style) names...   -> table and a picture"""
import sys,os,numpy as np,cv2
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import wig
R='/home/user/mulmaru/tools/hero/cuts/'
EY=dict(m=243,f=249); K=1.66; IPD=91.
def lum(I): return cv2.cvtColor(I,cv2.COLOR_BGR2GRAY).astype(np.float32)
def toref(I,ey):   # a 640 render cell into the 512 frame of the drawing (eyes on eyes)
    M=np.float32([[K,0,320-256*K],[0,K,230-ey*K]]); return cv2.warpAffine(I,M,(512,512),flags=cv2.WARP_INVERSE_MAP|cv2.INTER_AREA)
def cover(with_,without):
    a,b=cv2.GaussianBlur(lum(with_),(0,0),1),cv2.medianBlur(lum(without).clip(0,255).astype(np.uint8),41).astype(np.float32);   # the bare head without its brows: hair that falls over a brow counts as hair
    dark=np.percentile(a[a<=np.percentile(a,30)],50); return np.clip((b-a)/np.maximum(b-dark,25),0,1)
out=[]; big=cv2.imread(sys.argv[1]); names=sys.argv[2:]; rows=[]
for i,n in enumerate(names):
    s=n[0]; ey=EY[s]; S_=wig.Sheet(n); q=S_.q['front']; f=42.5/q[2]; M=np.float32([[f,0,256-q[3]*f],[0,f,ey-q[4]*f]]); ref=cv2.warpAffine(S_.D[:512,:512],M,(512,512),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE); base=cv2.warpAffine(S_.base[:512,:512],M,(512,512),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)   # drawings with a small head are brought to the size of the others
    # the drawing may sit a pixel or two off its base: good enough for columns 6 px wide
    cr=cover(ref,base); ours=toref(big[:640,i*2*640:(i*2+1)*640],ey); bare=toref(big[:640,(i*2+1)*640:(i*2+2)*640],ey); co=cover(ours,bare); top_=lambda c:np.median(c[ey-150:ey-120,236:276]); cr=np.clip(cr/top_(cr),0,1); co=np.clip(co/top_(co),0,1)
    mm=31.1*2/IPD   # one pixel of the drawing in millimetres (the eyes are 62 mm apart)
    cols=range(-78,79,12); line=[]
    for c in cols:
        x=256+c; top=ey-110; rr=cr[top:ey+10,x-6:x+6].mean(1); oo=co[top:ey+10,x-6:x+6].mean(1)
        def tip(v):   # the lowest row, from above, down to which more than a third is covered without a gap of 6 rows
            last=None; gap=0
            for y,q in enumerate(v):
                if q>.33: last=y; gap=0
                else:
                    gap+=1
                    if last is not None and gap>6: break
            return (top+(last if last is not None else 0)-ey)*mm
        band=slice(ey-75-top,ey-22-top)   # the brow band is left out of the cover: the drawn brows are dark too
        line.append((c*mm,tip(rr),tip(oo),rr[band].mean(),oo[band].mean()))
    L=np.array(line); print(n); print(' across mm   '+' '.join(f'{v:6.0f}' for v in L[:,0])); print(' end ref mm  '+' '.join(f'{v:6.1f}' for v in L[:,1])); print(' end ours mm '+' '.join(f'{v:6.1f}' for v in L[:,2])); print(' cover ref   '+' '.join(f'{v:6.2f}' for v in L[:,3])); print(' cover ours  '+' '.join(f'{v:6.2f}' for v in L[:,4]))
    print(f' mean: end off {np.mean(L[:,2]-L[:,1]):+.1f} mm (minus = ours shorter), worst {np.abs(L[:,2]-L[:,1]).max():.1f}; cover ref {L[:,3].mean():.2f} ours {L[:,4].mean():.2f}')
    def wide(c,h):   # how far apart the closed hair of the two sides is, h mm over the eyes
        v=cv2.blur(c,(9,9))[int(ey-h/mm)]; l=256; r=256
        while l>20 and v[l]<.82: l-=1
        while r<492 and v[r]<.82: r+=1
        return (r-l)*mm
    print(' open between the sides, mm (ref/ours) at 15, 25, 35, 45 mm over the eyes: '+' '.join(f'{wide(cr,h):.0f}/{wide(co,h):.0f}' for h in (15,25,35,45)))
    def face(c,h):   # from the middle outwards at h mm over the eyes: where closed hair begins on each side (skipping the eyes)
        v=cv2.blur(c,(7,7))[int(ey-h/mm)]; l=256-int(50/mm); r=256+int(50/mm)
        while l>4 and v[l]<.8: l-=1
        while r<508 and v[r]<.8: r+=1
        return (r-l)*mm
    print(' face open, mm (ref/ours) at +5, -10, -25, -40 mm from the eyes: '+' '.join(f'{face(cr,h):.0f}/{face(co,h):.0f}' for h in (5,-10,-25,-40)))
    rows.append(np.hstack([ref,ours,cv2.cvtColor((cr*255).astype(np.uint8),cv2.COLOR_GRAY2BGR),cv2.cvtColor((co*255).astype(np.uint8),cv2.COLOR_GRAY2BGR)]))
cv2.imwrite(sys.argv[1].replace('.png','_m.png'),np.vstack(rows))
