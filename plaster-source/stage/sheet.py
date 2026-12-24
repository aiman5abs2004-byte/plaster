# sheet.py out.png columns name ... : close-ups on one sheet (day light)
import sys; a=sys.argv; exec(open('view.py').read().split("if __name__")[0]); ims=[]
for n in a[3:]:
    c=load(f'out/{n}.raw'); v=c['sky']*.30+c['sun']*.75+c['gone']*.35+c['ledmask']*.05; ims.append(Image.fromarray((film(v)*255).astype('uint8')))
k=int(a[2]); w,h=ims[0].size; r=(len(ims)+k-1)//k; s=Image.new('L',(w*k+8*(k-1),h*r+8*(r-1)),255)
for i,m in enumerate(ims): s.paste(m,((i%k)*(w+8),(i//k)*(h+8)))
s.save(a[1]); print(s.size)
