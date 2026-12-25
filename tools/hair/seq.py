import json,struct,pickle
R='/mnt/game/Games/Goose-recovered/rpf9/packs.rpf'
E=[]
with open(R+'/index.jsonl') as fh:
    for i,l in enumerate(fh):
        if i>125000: break
        E.append(json.loads(l))
b=open(R+'/blobs.bin','rb')
def blob(i): e=E[i]; b.seek(e['pack_off']); return b.read(e['out_len'])
print({k:E[115575][k] for k in E[115575]})
out=[];last=None
for a,z in ((102000,105158),(105190,122474),(123665,124316)):
    i=a
    while i<z:
        e=E[i]
        if e.get('kind')=='zlib' and 300<=e['out_len']<=2000 and i+1<z:
            v=blob(i)
            if len(v)>0xd0 and struct.unpack_from('<I',v,0x1c)[0]==0x7d8f3db3:
                p=blob(i+1)
                ps,pe=struct.unpack_from('<2I',p,0x44); ns,u,npt=struct.unpack_from('<2HI',p,0x58)
                if ns and 0<npt<=256 and pe-ps==ns*npt*8:
                    out.append((i,len(v),struct.unpack_from('<2I',v,0xc8),ns,npt,u,ps,E[i+1]['src_off'],E[i+1]['comp_len'],E[i+1]['out_len'],E[i]['src_off'],v)); i+=2; continue
        i+=1
pickle.dump(out,open('/tmp/claude-1000/-home-villain/73425f37-8bfb-4fad-89c0-97785a5381d4/scratchpad/seq.pkl','wb'))
print(len(out))
for r in out:
    if 115440<=r[0]<=115760: print(r[0],r[1],'%08x %08x'%r[2],r[3],r[4],r[5],hex(r[10]),r[7]-(last or r[7])); last=r[7]
v=[r for r in out if r[0]==115619][0][11]
print([ '%x:%08x'%(o,struct.unpack_from('<I',v,o)[0]) for o in range(0,len(v)-3,4) if struct.unpack_from('<I',v,o)[0]])
