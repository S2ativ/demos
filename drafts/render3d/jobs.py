import json
P='/home/claude/bl/out/'
cat=[
 dict(id='malina',n=10,base=20,style={}),
 dict(id='vishnya',n=10,kinds='',extra='choco',style=dict(coat='#6b3b26',glaze='#1f0d08',sponge='#6d3a22',sponge2='#4a2313',cream='#8a5236',fill='#7d0a1c')),
 dict(id='fistashka',n=10,kinds='r',style=dict(coat='#c3d197',glaze='#fbf6e6',gsss=.3,sponge='#b4c06e',sponge2='#8d9d49',cream='#fff6e6',fill='#c4142f')),
 dict(id='medovik',n=10,kinds='',extra='honey',style=dict(coat='#e8bd80',glaze=None,sponge='#c98a3f',sponge2='#a8692a',cream='#fff1d8',thin=8)),
 dict(id='barhat',n=10,kinds='',extra='velvet',style=dict(coat='#fffaf4',glaze='#fffdf8',gsss=.3,sponge='#a3182a',sponge2='#7a0d1c',cream='#fffaf2',fill='#fffaf2')),
 dict(id='chernika',n=10,kinds='b',base=22,style=dict(coat='#c3b7e6',glaze='#35245e',sponge='#efd9a4',sponge2='#dbb76f',cream='#d8cdf2',fill='#35245e')),
 dict(id='karamel',n=10,kinds='',extra='caramel',style=dict(coat='#f6e2c6',glaze='#a4550f',gsss=.35,sponge='#d99a4e',sponge2='#b87631',cream='#ffefd6',fill='#b0601a')),
 dict(id='limon',n=10,kinds='',extra='lemon',style=dict(coat='#fffbe8',glaze='#ffc928',gsss=.35,sponge='#fbe6a2',sponge2='#eecb6a',cream='#fffdf2',fill='#ffc928')),
 dict(id='bento',n=1.0001,out=0,R=1.12,kinds='',extra='bento',style=dict(coat='#fff3ee',glaze=None),t=(0,0,.75),lens=200),
]
def jobs(d,**k):
    out=[]
    for c in cat:
        q={**c,'file':P+d+'/'+c['id']+'.png',**k}; q.pop('id'); q.setdefault('R',2.05); q.setdefault('t',(.42,0,.72)); q.setdefault('lens',168); out.append(q)
    return out
json.dump(dict(w=430,h=430,s=10,jobs=jobs('ct')),open('ct.json','w'))
order=[12,6,30,18,24,9,15,21,27,8,10,14,16,20,22,26,28,7,11,13,17,19,23,25,29]
json.dump(dict(w=1240,h=980,s=26,jobs=[dict(n=n,file=P+'cake/%02d.png'%n) for n in order]),open('cake.json','w'))
json.dump(dict(w=960,h=960,s=26,jobs=jobs('cat')),open('cat.json','w'))
