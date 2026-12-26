# Bentuk dasar MakeHuman (CC0) -> numpy
import numpy as np, os
S=os.environ['MAKEHUMAN'].replace('\\','/').rstrip('/')+'/' # folder berisi repo/ (github.com/makehumancommunity/makehuman) dan aset/ (isi makehuman_system_assets_cc0.zip)
D=S+'repo/makehuman/data/'
def load(p):
    V=[];T=[];F={};g='x'
    for l in open(p,encoding='utf8',errors='ignore'):
        q=l.split()
        if not q: continue
        if q[0]=='v': V.append([float(a) for a in q[1:4]])
        elif q[0]=='vt': T.append([float(a) for a in q[1:3]])
        elif q[0]=='g': g=q[1]
        elif q[0]=='f': F.setdefault(g,[]).append([[int(b) if b else 0 for b in (a.split('/')+[''])[:2]] for a in q[1:]])
    return np.array(V),np.array(T),F
def target(n,N=19158):
    o=np.zeros((N,3))
    for l in open(D+'targets/'+n+'.target',encoding='utf8',errors='ignore'):
        q=l.split()
        if len(q)==4 and q[0].isdigit(): o[int(q[0])]=[float(a) for a in q[1:]]
    return o
