import { art, ratio, request, visual, type Story } from './story'

function download(blob:Blob,name:string){
  const a=document.createElement('a')
  a.download=name
  a.href=URL.createObjectURL(blob)
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

export async function savePage(s:Story,format:string,bubbles:boolean){
  if(format==='json')return download(new Blob([JSON.stringify(request(s),null,2)],{type:'application/json'}),`${s.title}.json`)
  const page=document.createElement('canvas'),w=900,h=Math.round(w/ratio(s)),g=16
  page.width=(w+g)*s.columns+g
  page.height=(h+g)*Math.ceil(s.panels.length/s.columns)+g
  const ctx=page.getContext('2d')!
  ctx.fillRect(0,0,page.width,page.height)
  await document.fonts.ready
  for(const [i,p] of s.panels.entries()){
    const image=new Image()
    if(p.imageUrl)image.crossOrigin='anonymous'
    image.src=p.imageUrl??art(s.theme,p.art)
    await image.decode()
    ctx.save()
    ctx.translate(g+i%s.columns*(w+g),g+Math.floor(i/s.columns)*(h+g))
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip()
    const style=visual(s,p),scale=Math.max(w/image.width,h/image.height)*style.scale
    const iw=image.width*scale,ih=image.height*scale
    ctx.filter=style.filter
    ctx.drawImage(image,(w-iw)/2,(h-ih)/2,iw,ih)
    ctx.filter='none'
    if(bubbles&&p.dialogueCaption){
      ctx.font='bold 37px Inter Variable, Noto Sans SC, sans-serif'
      const lines=['']
      for(const c of p.dialogueCaption){
        if(ctx.measureText(lines[lines.length-1]+c).width>465)lines.push('')
        lines[lines.length-1]+=c
      }
      const bw=Math.max(...lines.map(l=>ctx.measureText(l).width))+88,bh=lines.length*48+54
      const right=p.position%2===1,bottom=p.position>1
      ctx.translate(right?w-bw-40:40,bottom?h-bh-52:45)
      ctx.fillStyle='white';ctx.lineWidth=6
      if(!p.caption){
        ctx.beginPath();const x=right?bw*.4:bw*.6,y=bottom?10:bh-10
        ctx.moveTo(x-18,y);ctx.lineTo(x+(right?-43:43),y+(bottom?-46:46));ctx.lineTo(x+18,y);ctx.stroke();ctx.fill()
      }
      ctx.beginPath();ctx.roundRect(0,0,bw,bh,p.caption?1:bh/2);ctx.stroke();ctx.fill()
      ctx.fillStyle='#0a0b0e';ctx.textAlign='center';ctx.textBaseline='middle'
      lines.forEach((l,j)=>ctx.fillText(l,bw/2,51+j*48))
    }
    ctx.restore()
  }
  if(format==='pdf'){
    const {jsPDF}=await import('jspdf')
    const doc=new jsPDF({orientation:page.width>page.height?'landscape':'portrait',unit:'pt',format:[page.width,page.height]})
    doc.addImage(page.toDataURL('image/jpeg',.94),'JPEG',0,0,page.width,page.height)
    doc.save(`${s.title}.pdf`)
  }else{
    const blob=await new Promise<Blob>((resolve,reject)=>page.toBlob(b=>b?resolve(b):reject()))
    download(blob,`${s.title}.png`)
  }
}
