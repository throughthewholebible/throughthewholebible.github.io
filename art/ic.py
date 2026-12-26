"""The TTWB logo as a drawing, in different colours."""
def cloud(x,y,s,o): return f'<g transform="translate({x} {y}) scale({s})" fill="#fff" opacity="{o}"><ellipse cx="0" cy="0" rx="62" ry="17"/><circle cx="-24" cy="-12" r="20"/><circle cx="6" cy="-22" r="28"/><circle cx="34" cy="-8" r="18"/></g>'
def art(inner,ring,ray,page,line,edge,clouds=False,outline=None):
    c=''
    if clouds: c=cloud(70,150,.95,.9)+cloud(452,140,.9,.9)+cloud(150,452,1.25,.75)+cloud(352,468,1.3,.75)
    S=f'stroke="{outline}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"' if outline else ''
    rays=''.join(f'<path d="{d}"/>' for d in('M256 99V187','M175 135L211 199','M337 135L301 199','M116 194L179 231','M396 194L333 231'))
    pg='M84 290Q180 250 256 304Q332 250 428 290V383Q332 345 256 398Q180 345 84 383Z'
    ln=''.join(f'<path d="M108 {y}Q174 {y-22} 230 {y+13}M404 {y}Q338 {y-22} 282 {y+13}"/>' for y in(304,329,354))
    return f'''<defs><clipPath id="k"><circle cx="256" cy="256" r="240"/></clipPath><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{inner[0]}"/><stop offset="1" stop-color="{inner[1]}"/></linearGradient></defs>
<circle cx="256" cy="256" r="244" fill="url(#g)"/><g clip-path="url(#k)">{c}</g>
<g fill="none" stroke="{ray}" stroke-width="16" stroke-linecap="round">{rays}</g>
<path d="{pg}" fill="{page}" {S}/><g fill="none" stroke="{line}" stroke-width="7" stroke-linecap="round">{ln}</g>
<path d="M73 403Q178 362 256 417Q334 362 439 403" fill="none" stroke="{edge}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="256" cy="256" r="244" fill="none" stroke="{ring}" stroke-width="17"/>'''
Y='#FFD54A'; B='#8A6A2B'; P='#FFFDF5'; NV='#12305E'
OPT={
 'A':('White border, sky with clouds','#FFFFFF',art(('#1677D9','#5DB8F7'),'#F5B921',Y,P,B,Y,True,NV)),
 'B':('Red border, bright blue inside','#D62828',art(('#0B57C4','#2C8EF2'),Y,Y,P,B,Y)),
 'C':('Gold border, bright blue inside','#FFC93C',art(('#0B57C4','#2C8EF2'),'#FFFFFF',Y,P,B,Y)),
 'D':('Sky everywhere, no dark border','linear-gradient(#1677D9,#63BDF8)',art(('#1677D9','#63BDF8'),Y,Y,P,B,Y,True,NV)),
}
def svg(a,s): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="{s}" height="{s}">{a}</svg>'
def tile(k,s,r=.22,pad=.1): n,bg,a=OPT[k]; return f'<div style="width:{s}px;height:{s}px;background:{bg};border-radius:{s*r}px;box-shadow:0 0 0 1px #0002;display:grid;place-items:center">{svg(a.replace(chr(34)+"g"+chr(34),chr(34)+"g"+k+str(s)+chr(34)).replace("url(#g)",f"url(#g{k}{s})").replace("url(#k)",f"url(#k{k}{s})").replace(chr(34)+"k"+chr(34),chr(34)+"k"+k+str(s)+chr(34)),s*(1-2*pad))}</div>'
