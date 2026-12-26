# Susun kepala: bentuk dasar + raut, dalam ruang game (y atas, muka ke -z, meter)
from dasar import *
V,T,F=load(D+'3dobjs/base.obj')
X='expression/units/asian/'
def both(n): return target(n)+target(n.replace('/l-','/r-'))
ID=target('macrodetails/asian-male-young')+target('macrodetails/universal-male-young-averagemuscle-averageweight')
# watak wajah: rahang lebih tegas, hidung sedikit lebih lebar, kelopak berlipat, tidak kekanak-kanakan
for n,w in [('head/head-age-incr',.12),('head/head-square',.22),('chin/chin-width-incr',.15),('nose/nose-scale-horiz-incr',.12),('nose/nose-volume-decr',.1),('head/head-fat-decr',.25),('eyebrows/eyebrows-trans-forward',.25),('neck/neck-scale-horiz-incr',.35),('neck/neck-scale-depth-incr',.2),('mouth/mouth-lowerlip-volume-incr',.1)]: ID=ID+w*target(n)
for n,w in [('eyes/l-eye-epicanthus-out',.25),('cheek/l-cheek-bones-incr',.2),('eyes/l-eye-height2-incr',.12)]: ID=ID+w*both(n)
ID=ID+.28*(target('expression/units/asian/eye-left-opened-up')+target('expression/units/asian/eye-right-opened-up'))
B=V+ID
# watak wajah lain, ditambahkan di atas wajah pertama; raut dan tekstur normalnya dipakai bersama
def watak(A,L):
    o=B.copy()
    for n,w in A: o+=w*target(n)
    for n,w in L: o+=w*both(n)
    return o
WATAK={
 'kacamata':watak([('head/head-oval',.35),('nose/nose-hump-incr',.3),('nose/nose-scale-horiz-decr',.25),('nose/nose-scale-depth-incr',.12),('eyebrows/eyebrows-angle-up',.35),('eyebrows/eyebrows-trans-down',.25),('head/head-age-incr',.15)],[('cheek/l-cheek-bones-incr',.2)]),
 'kumis':watak([('head/head-age-incr',.42),('head/head-square',.3),('head/head-fat-incr',.3),('nose/nose-scale-horiz-incr',.4),('nose/nose-flaring-incr',.35),('nose/nose-hump-incr',.25),('chin/chin-width-incr',.35),('chin/chin-prominent-incr',.2),('eyebrows/eyebrows-trans-down',.35),('eyebrows/eyebrows-trans-forward',.3),('mouth/mouth-laugh-lines-in',.45),('mouth/mouth-scale-horiz-incr',.2),('mouth/mouth-upperlip-volume-decr',.2)],[('cheek/l-cheek-volume-incr',.35),('eyes/l-eye-bag-incr',.45),('eyes/l-eye-eyefold-down',.25)]),
 'balaklava':watak([('head/head-rectangular',.4),('chin/chin-prominent-incr',.3),('nose/nose-hump-incr',.45),('nose/nose-scale-depth-incr',.25),('nose/nose-scale-horiz-incr',.1),('chin/chin-width-incr',.2)],[]),
}
idx=lambda g:np.unique([c[0]-1 for f in F[g] for c in f])
def eye(P,g): p=P[idx(g)]; return (p.min(0)+p.max(0))/2
mata=lambda P:(eye(P,'helper-l-eye'),eye(P,'helper-r-eye')); eL,eR=mata(B); ER=(np.ptp(B[idx('helper-l-eye')],0)[:2].mean())/2
SC=.1*1.045
C=(eL+eR)/2; G0=np.array([0,1.6632,-.0785])
def game(P,c=None): return (np.asarray(P,float)-(C if c is None else c))*SC*np.array([-1,1,-1])+G0 # c: titik tengah kedua mata
# raut: jumlah satuan ekspresi MakeHuman
def ex(*L):
    o=np.zeros_like(V)
    for n,w in L: o+=w*target(X+n)
    return o
RAUT={
 'pejamKiri':ex(('eye-left-closure',1)),'pejamKanan':ex(('eye-right-closure',1)),
 'alisNaik':ex(('eyebrows-left-up',.8),('eyebrows-right-up',.8),('eyebrows-left-inner-up',.35),('eyebrows-right-inner-up',.35)),
 'kernyit':ex(('eyebrows-left-down',.95),('eyebrows-right-down',.95),('nose-compression',.35),('nose-left-elevation',.25),('nose-right-elevation',.25)),
 'buka':ex(('mouth-open',.8)),
 'senyum':ex(('mouth-corner-puller',.6)),
 'cemberut':ex(('mouth-depression',.55)),
}
