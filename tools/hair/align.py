import pickle,struct,sys,json,re,itertools
import numpy as np
sys.path.insert(0,'/home/villain/larp-test/cac-menu/tools/meshrender'); sys.path.insert(0,'/home/villain/larp-test/cac-menu/hair-retarget')
import drawable as d, gamedata as g
def pos(m): return np.asarray(m[0].P,dtype=np.float32)
def gap(q,h): return float(np.median(np.sqrt(((q[::max(1,len(q)//24),None,:]-h[None])**2).sum(2).min(1))))
S='/tmp/claude-1000/-home-villain/73425f37-8bfb-4fad-89c0-97785a5381d4/scratchpad/'
P,base,idx=pickle.load(open(S+'pieces.pkl','rb')); L=pickle.load(open(S+'dic.pkl','rb'))
dump=d.Rpf9Dump(g.G.RPF9,'packs.rpf'); T={}
for rig,e in (('fr1',36005),('mr1',36023)): T[rig]=pos(d.load_drawable(dump,e))
R='/mnt/game/Games/Goose-recovered/rpf9/packs.rpf'; off={}
with open(R+'/index.jsonl') as fh:
    for i,l in enumerate(fh):
        if i>122480: break
        if i>=105190: e=json.loads(l); off[i]=(e['pack_off'],e['out_len'])
b=open(R+'/blobs.bin','rb'); rows=[]
for p in P[base:]:
    r=p['rows'][0]
    if r[0]>=122474: break
    o,n=off[r[0]+1]; b.seek(o); v=b.read(n); ns,npt,ps=r[3],r[4],r[6]
    q=np.frombuffer(v,'<f2',4*ns*npt,ps).reshape(ns,npt,4)[:,:,:3].astype(float); root=q[:,0]; f=gap(root,T['fr1']); m=gap(root,T['mr1'])
    rows.append((r[0],f*1e3,m*1e3,ns,npt,q[:,:,2].min(),root[:,2].mean(),r[2][1],np.linalg.norm(np.diff(q,axis=1),axis=2).sum(1).mean()))
pickle.dump(rows,open(S+'rows.pkl','wb'))
rig=['f' if a[1]<a[2] else 'm' for a in rows]; print(len(rows))
runs=[(k,len(list(x))) for k,x in itertools.groupby(rig)]; print('found',[f'{k}{n}' for k,n in runs])
exp=[]
for n in sorted(k for k in L if k.startswith('hair')):
    k='f' if '_fr1' in n else 'm' if '_mr1' in n else '?'; c=(len(L[n])+1)//2; f=re.sub(r'_(fr1|mr1).*','',n)
    if exp and exp[-1][0]==k and exp[-1][2][-1]==f: exp[-1][1]+=c
    else: exp.append([k,c,[f]])
print('expected',[f'{k}{n} {x[0]}' for k,n,x in exp])
