import {useRef,useState} from 'react'
import { Check, ChevronDown, Download, Expand, Maximize, MessageCircle, MessageCircleOff, Minus, Pencil, Plus, RefreshCw, Shrink, SquarePen } from 'lucide-react'
import { art, number, ratio, visual, type Story, type T } from './story'

export function Page({s,t,selected,select,move,render,dialog,bubbles,busy,zoom=100}:{s:Story;t:T;selected?:number;select?:(i:number)=>void;move?:(i:number,j:number)=>void;render?:(i:number)=>void;dialog?:(i:number)=>void;bubbles:boolean;busy?:boolean;zoom?:number}){
  const drag=useRef(-1)
  const [target,setTarget]=useState(-1)
  const rows=s.panels.length/s.columns
  const aspect=ratio(s)
  return <div className={'page '+(s.columns===1?'strip':'')} style={{gridTemplateColumns:`repeat(${s.columns},minmax(0,1fr))`,width:`calc(min(100%, ${s.columns===1?'80cqh':`calc(${100*aspect*s.columns/rows}cqh - 14px)`}) * ${zoom/100})`}}>
    {s.panels.map((p,i)=>{
      const style=visual(s,p)
      return <div className={'frame '+(selected===i?'active ':'')+(target===i?'drop':'')} key={p.id} style={{aspectRatio:aspect}} draggable={!!move}
        onDragStart={e=>{drag.current=i;e.dataTransfer.effectAllowed='move'}} onDragEnd={()=>{drag.current=-1;setTarget(-1)}} onDragOver={e=>{e.preventDefault();if(drag.current>=0)setTarget(i)}} onDrop={e=>{e.preventDefault();if(drag.current>=0)move?.(drag.current,i);setTarget(-1)}}>
        <button aria-pressed={select?selected===i:undefined} disabled={!select} className="picture" onClick={()=>select?.(i)} onDoubleClick={()=>dialog?.(i)} aria-label={`${t('分镜','Panel')} ${number(i+1)}`}>
          <img draggable={false} style={{filter:style.filter,transform:`scale(${style.scale})`}} src={p.imageUrl??art(s.theme,p.art)} alt=""/>
        </button>
        {select&&<span className="num">{number(i+1)}</span>}
        {p.dialogueCaption&&bubbles&&<button disabled={!dialog} onClick={()=>dialog?.(i)} className={`balloon pos${p.position} ${p.caption?'caption':''}`}>{p.dialogueCaption}</button>}
        {dialog&&<div className="panelTools"><button title={t('编辑分镜','Edit panel')} onClick={()=>dialog(i)}><SquarePen/></button><button title={t('重新生成此格','Regenerate panel')} disabled={busy} onClick={()=>render?.(i)}><RefreshCw/></button></div>}
      </div>
    })}
  </div>
}
type Props = Parameters<typeof Page>[0] & {openExport:()=>void;setTitle:(v:string)=>void;toggle:()=>void}
export function Canvas({openExport,setTitle,toggle,...props}:Props){
  const {t,s,bubbles}=props
  const [zoom,setZoom]=useState(100)
  const [full,setFull]=useState(false)
  const [renaming,rename]=useState(false)
  const scroll=useRef<HTMLDivElement>(null)
  return <main className={full?'full':''} onKeyDown={e=>{if(e.key==='Escape')setFull(false)}}>
    <div className="canvasHeading">
      {renaming?<form onSubmit={e=>{e.preventDefault();rename(false)}}><input autoFocus aria-label={t('项目标题','Project title')} value={s.title} onChange={e=>setTitle(e.target.value)} maxLength={40} onBlur={()=>rename(false)}/><button aria-label={t('确认标题','Confirm title')}><Check/></button></form>:<button disabled={props.busy} onClick={()=>rename(true)}><h2 className="truncate">{s.title||t('未命名','Untitled')}</h2><Pencil/></button>}
      <button aria-haspopup="dialog" className="export ml-auto" onClick={openExport}><Download/>{t('导出','Export')}<ChevronDown/></button>
    </div>
    <div className="desk" ref={scroll}><div className="sheet"><Page {...props} move={props.busy?undefined:props.move} dialog={props.busy?undefined:props.dialog} zoom={zoom}/></div></div>
    <div className="toolbar" role="group" aria-label={t('画布工具','Canvas controls')}>
      <button title={t('缩小','Zoom out')} disabled={zoom<=50} onClick={()=>setZoom(zoom-10)}><Minus/></button>
      <button title={t('重置缩放','Reset zoom')} className="percent" onClick={()=>setZoom(100)}>{zoom}%</button>
      <button title={t('放大','Zoom in')} disabled={zoom>=200} onClick={()=>setZoom(zoom+10)}><Plus/></button>
      <em/><button title={t('适应画布','Fit canvas')} onClick={()=>{setZoom(100);scroll.current?.scrollTo?.(0,0)}}><Maximize/></button>
      <button aria-pressed={bubbles} title={t('显示对白','Show dialogue')} onClick={toggle}>{bubbles?<MessageCircle/>:<MessageCircleOff/>}</button>
      <em/><button aria-pressed={full} title={full?t('退出全屏','Exit fullscreen'):t('全屏预览','Fullscreen preview')} onClick={()=>setFull(!full)}>{full?<Shrink/>:<Expand/>}</button>
    </div>
  </main>
}
