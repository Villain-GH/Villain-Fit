import pickle,struct,collections,re
S='/tmp/claude-1000/-home-villain/73425f37-8bfb-4fad-89c0-97785a5381d4/scratchpad/'
seq=pickle.load(open(S+'seq.pkl','rb')); L=pickle.load(open(S+'dic.pkl','rb'))
# pieces: resources with the same (piece id, category, points); fewer strands each time; lods of one piece may be interleaved with the next one's
P=[]  # each: list of rows
for r in seq:
    k=(r[2],r[4],r[1])
    for p in reversed(P[-6:]):
        if p['k']==k and p['rows'][-1][3]>r[3] and r[0]-p['rows'][-1][0]<=24 and len(p['rows'])<4 and 0.4<r[3]/p['rows'][-1][3]<0.85: p['rows'].append(r); break
    else: P.append({'k':k,'rows':[r]})
print('pieces',len(P),collections.Counter(len(p['rows']) for p in P))
fam=collections.OrderedDict()
for n in sorted(L): fam.setdefault(re.sub(r'_(fr1|mr1).*','',n),[]).append(n)
tot=sum((len(v)+1)//2 for v in L.values()); print('dictionary styles',len(L),'pieces',tot, 'even lens',sum(len(v)%2==0 for v in L.values()))
print([(f,len(v),sum((len(L[n])+1)//2 for n in v)) for f,v in fam.items()][:70])
def rng(a,z): return sum(a<=p['rows'][0][0]<z for p in P)
print('cs',rng(102000,105158),'hair',rng(105190,122474),'player',rng(123665,124316))
known={'beachy035':115575,'90s037':115673,'braids':111598,'dread':110894,'pigtails':117601,'mullet':116739,'pixie':118381}
base=[i for i,p in enumerate(P) if p['rows'][0][0]>=105190][0]; idx={}
c=0
for n in sorted(L):
    if n.startswith('hair'): idx[n]=c; c+=(len(L[n])+1)//2
print('hair total',c)
for k,e in known.items():
    i=[i for i,p in enumerate(P) if p['rows'][0][0]==e]; print(k,i and i[0]-base)
for n in ('hairlob_fr1_035_wavy_l08_non_sm_m_full','hairlob_fr1_037_straight_l06_non_sr_n_full'): print(n,idx[n])
pickle.dump((P,base,idx),open(S+'pieces.pkl','wb'))
