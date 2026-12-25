import pickle,re,sys,json,struct
import numpy as np
P,base,idx=pickle.load(open('pieces.pkl','rb')); L=pickle.load(open('dic.pkl','rb')); rows=pickle.load(open('rows.pkl','rb')); N=len(rows)
R='/mnt/game/Games/Goose-recovered/rpf9/packs.rpf'; off={}
with open(R+'/index.jsonl') as fh:
    for i,l in enumerate(fh):
        if i>122480: break
        if i>=105190: e=json.loads(l); off[i]=(e['pack_off'],e['out_len'])
b=open(R+'/blobs.bin','rb'); tort=[]
for p in P[base:base+N]:
    r=p['rows'][0]; o,n=off[r[0]+1]; b.seek(o); v=b.read(n); q=np.frombuffer(v,'<f2',4*r[3]*r[4],r[6]).reshape(r[3],r[4],4)[:,:,:3].astype(float)
    pl=np.linalg.norm(np.diff(q,axis=1),axis=2).sum(1); tort.append(float(np.median(pl/np.maximum(np.linalg.norm(q[:,-1]-q[:,0],axis=1),.005))))
ln=np.array([r[8] for r in rows]); tort=np.array(tort); gapf=np.array([r[1] for r in rows]); gapm=np.array([r[2] for r in rows]); st=np.array([r[3] for r in rows])
lt=np.log(np.clip(tort,1,4)); ll=np.log(np.clip(ln,.003,1))
names=sorted(k for k in L if k.startswith('hair')); C=[(len(L[n])+1)//2 for n in names]
lab=[(re.search(r'_(straight|wavy|curly|coily|braided|kinky|thick|[a-z]+)_l(\d\d)',n) or [0,'?','00']) for n in names]; lab=[(x[1],x[2]) for x in lab]
rig=['f' if '_fr1' in n else 'm' for n in names]
rc=np.where(np.array([1 if r=='f' else 0 for r in rig])[:,None]==1,np.clip((gapf-gapm)/8,0,3),np.clip((gapm-gapf)/8,0,3))
def stat(i,j): # weighted by strand count: long pieces decide the length
    w=st[i:j].astype(float); return np.log(np.average(ln[i:j]**2,weights=w)**.5+1e-3), np.average(lt[i:j],weights=w*ln[i:j])
mu={}
at={rows[k][0]:k for k in range(N)}
START={'hairlob_fr1_035_wavy_l08_non_sm_m_full':at[115575],'hairlob_fr1_036_wavy_l08_non_sf_n_full':at[115635],'hairpixie_fr1_008_curly_l03_non_sr_p_full':at[118381],'hairmullet_fr1_007_straight_l07_non_sf_n_full':at[116739],'hairpigtails_fr1_001_braided_l05_non_sm_n_full':at[117601]}
def solve(mu):
    M=len(names); INF=1e9; D={0:0.}; B=[]; cum=0
    csum=np.concatenate([np.zeros((M,1)),np.cumsum(rc,1)],1)
    for s in range(M):
        nd={};bk={}
        for i,c0 in D.items():
            if names[s] in START and i!=START[names[s]]: continue
            for k in range(max(0,C[s]-3),C[s]+3):
                j=i+k
                if j>N: break
                d=C[s]-k; c=c0+(3.2*d if d>0 else -4.5*d)
                if k: 
                    c+=csum[s,j]-csum[s,i]
                    if mu:
                        a,t=stat(i,j); m=mu.get(('l',lab[s][1]))
                        if m: c+=min(4,.5*((a-m[0])/m[1])**2)
                        m=mu.get(('t',lab[s][0]))
                        if m: c+=min(4,.5*((t-m[0])/m[1])**2)
                if c<nd.get(j,INF): nd[j]=c; bk[j]=i
        best=min(nd.values()) if nd else 0; D={j:c for j,c in nd.items() if c<best+140}; B.append(bk)
    j=N if N in D else min(D,key=lambda x:D[x]+3*abs(N-x)); print('cost',D[j],'end',j,N); cut=[j]
    for s in range(M-1,-1,-1): j=B[s][j]; cut.append(j)
    return cut[::-1]
for it in range(4):
    cut=solve(mu); mu={}; col={}
    for s in range(len(names)):
        i,j=cut[s],cut[s+1]
        if j>i: a,t=stat(i,j); col.setdefault(('l',lab[s][1]),[]).append(a); col.setdefault(('t',lab[s][0]),[]).append(t)
    for k,v in col.items():
        if len(v)>5: v=np.array(v); m=np.median(v); mu[k]=(m,max(.08,1.48*np.median(abs(v-m))))
print({k:tuple(round(x,2) for x in v) for k,v in sorted(mu.items())})
res={}
for s,n in enumerate(names): res[n]=[rows[k][0] for k in range(cut[s],cut[s+1])]
for n in ('hairlob_fr1_035_wavy_l08_non_sm_m_full','hairlob_fr1_037_straight_l06_non_sr_n_full'): print(n,res[n])
for e,w in ((110894,'dreadlocks'),(111598,'dutch braids'),(117601,'pigtails'),(116739,'mullet'),(118381,'pixie')):
    print(w,e,[(n,len(v),v[0]) for n,v in res.items() if v and v[0]<=e<=v[-1]+6])
print('exact',sum(cut[s+1]-cut[s]==C[s] for s in range(len(names))),'of',len(names)); json.dump(res,open('hairmap.json','w'))
