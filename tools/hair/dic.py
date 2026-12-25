import sys,struct,pickle,json,collections
sys.path.insert(0,'/home/villain/larp-test/cac-menu/tools/meshrender')
import gamedata as g
S='/tmp/claude-1000/-home-villain/73425f37-8bfb-4fad-89c0-97785a5381d4/scratchpad/'
dr=g.drawable_index(g.G.RPF9); R='/mnt/game/Games/Goose-recovered/rpf9/packs.rpf'
E=[]
with open(R+'/index.jsonl') as fh:
    for i,l in enumerate(fh):
        if i>124830: break
        E.append(json.loads(l))
b=open(R+'/blobs.bin','rb'); buf=b''
for i in range(124730,124810): b.seek(E[i]['pack_off']); buf+=b.read(E[i]['out_len'])
print(len(buf)); names={k:v[0][2] for k,v in dr.items() if 'hair' in v[0][2] or v[0][2].startswith(('player','cs_','u_'))}
L={}
for o in range(0,len(buf)-32,8):
    k=struct.unpack_from('<Q',buf,o)[0]
    if k in names:
        a,c,p=struct.unpack_from('<3Q',buf,o+8)
        if a==0 and c==0 and p>>28==5:
            q=p-0x50000000
            if q+4<len(buf):
                n=struct.unpack_from('<I',buf,q)[0]
                if n%4==0 and 0<n<4000: L[names[k]]=struct.unpack_from('<%dI'%(n//4-1),buf,q+4)
print(len(L)); pickle.dump(L,open(S+'dic.pkl','wb'))
seq=pickle.load(open(S+'seq.pkl','rb'))
for n in ('hairlob_fr1_035_wavy_l08_non_sm_m_full',): print(n,L.get(n) and [hex(x) for x in L[n]])
for n in sorted(L): 
    if n.startswith('hairlob_fr1'): print(n,len(L[n]))
c=collections.Counter(x for v in L.values() for x in v); print(c.most_common(5),len(c))
# do any list values occur in strand headers?
hv=collections.Counter()
for r in seq:
    v=r[11]
    for o in range(0,len(v)-3,4):
        x=struct.unpack_from('<I',v,o)[0]
        if x in c: hv[o]+=1
print('in headers',hv.most_common(5))
