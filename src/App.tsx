import {useEffect,useRef,useState} from 'react'
import { Check, ChevronDown, Download, FileJson, FileText, Grid2X2, Image, Languages, RefreshCw, Settings as Gear, Unplug } from 'lucide-react'
import { Canvas, Page } from './Canvas'
import { Controls, PanelFields } from './Controls'
import { Pipeline, type Result } from './Pipeline'
import { emptySettings, Modal, Settings } from './Settings'
import { savePage } from './export'
import { layoutIndex, layouts, number, preset, request, translate, type Story, type Panel, type T } from './story'
import { bridge, client, renderLive, type Health } from './api'

const zh:T=a=>a,en:T=(_,b)=>b
const initial=preset(zh)
type Dialog='settings'|'export'|'panel'|'live'|null
export default function App(){
  const [english,language]=useState(false),t=english?en:zh
  const [s,set]=useState(initial)
  const [results,history]=useState<Result[]>([{story:initial,english:false,seconds:12.6},{story:preset(zh,1),english:false,seconds:16.2},{story:preset(zh,2),english:false,seconds:13.4}])
  const [single,one]=useState<number|undefined>()
  const [progress,percent]=useState(100),busy=progress<100
  const [live,mode]=useState(false)
  const [health,setHealth]=useState<'pending'|'offline'|Health['mode']>('pending')
  const active=useRef<AbortController>()
  const [elapsed,setElapsed]=useState(0)
  useEffect(()=>{
    if(!live)return
    const controller=new AbortController()
    setHealth('pending')
    client.health(controller.signal).then(info=>{
      if(!controller.signal.aborted)setHealth(info.mode)
    }).catch(()=>{if(!controller.signal.aborted)setHealth('offline')})
    return ()=>{controller.abort();active.current?.abort()}
  },[live])
  const [config,save]=useState(emptySettings)
  const [selected,select]=useState(0)
  const [script,setScript]=useState(false)
  const [portrait,setPortrait]=useState('')
  const [locked,setLocked]=useState(true)
  const [bubbles,show]=useState(true)
  const [modal,dialog]=useState<Dialog>(null)
  const [format,choose]=useState('png')
  const [error,failed]=useState(false)
  const [saving,savingFile]=useState(false)
  const [saved,notify]=useState(false)
  const timer=useRef<number>()
  const title=t('SuperAI 漫剧画坊','SuperAI StoryComic Studio')
  useEffect(()=>{document.title=title;document.documentElement.lang=english?'en':'zh-CN'},[english,title])
  useEffect(()=>{const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')dialog(null)};window.addEventListener('keydown',escape);return()=>{window.clearInterval(timer.current);window.removeEventListener('keydown',escape)}},[])
  useEffect(()=>{if(saved){const id=window.setTimeout(()=>notify(false),2000);return()=>window.clearTimeout(id)}},[saved])
  function patch(v:Partial<Story>){set(old=>({...old,...v}))}
  function edit(v:Partial<Panel>){patch({panels:s.panels.map((p,i)=>i===selected?{...p,...v}:p)})}
  function move(i:number,j:number){const panels=[...s.panels];panels.splice(j,0,...panels.splice(i,1));select(j);patch({panels})}
  function changeLayout(index:number){
    const [layout,columns,n]=layouts(t)[index]
    const extras=preset(t,s.theme,true).panels.filter(p=>!s.panels.some(old=>old.id===p.id)).map(p=>({...p,scenePrompt:p.scenePrompt.replace('[Hero]',`[${s.characterTag}]`)}))
    patch({layout,columns,panels:[...s.panels,...extras].slice(0,n)})
    select(0)
  }
  function load(next:Story){set(next);select(0);setPortrait('');one(undefined);show(true)}
  function switchLanguage(){
    const next=english?zh:en
    set(translate(s,t,next));history(results.map(r=>({...r,english:!english,story:translate(r.story,t,next)})));language(!english)
  }
  const duration=1.1+(single==null?s.panels.length:1)*s.numSteps*.029
  function cancel(){
    active.current?.abort();active.current=undefined
    window.clearInterval(timer.current);percent(100);one(results[0].single)
  }
  function render(index?:number){
    if(busy)return
    const seed=locked?s.seed:Math.floor(Math.random()*1e8)
    const output={...s,seed,panels:s.panels.map((p,i)=>index===undefined||index===i?{...p,imageUrl:undefined,revision:p.revision+1}:p)}
    const seconds=1.1+(index==null?s.panels.length:1)*s.numSteps*.029
    one(index);percent(0);dialog(null)
    if(live){
      const controller=new AbortController(),start=performance.now()
      active.current=controller
      setElapsed(0)
      const input=request(output)
      if(index!==undefined){input.panels=[input.panels[index]];input.idLength=1}
      renderLive(input,controller.signal,event=>{
        if(controller.signal.aborted)return
        percent(event.progress);setElapsed((performance.now()-start)/1000)
      }).then(job=>{
        if(controller.signal.aborted)return
        const images=new Map(job.artifacts.map(a=>[a.panelId,bridge+a.url]))
        const story={...output,panels:output.panels.map(p=>({...p,imageUrl:images.get(p.id)??p.imageUrl}))}
        active.current=undefined
        set(story);percent(100)
        history(old=>[{story,english,seconds:(performance.now()-start)/1000,single:index},...old].slice(0,12))
      }).catch(()=>{
        if(controller.signal.aborted)return
        cancel();dialog('live')
      })
      return
    }
    let step=0
    timer.current=window.setInterval(()=>{
      step+=2;percent(step)
      if(step===100){
        window.clearInterval(timer.current)
        set(output);history(old=>[{story:output,english,seconds,single:index},...old].slice(0,12))
      }
    },seconds*20)
  }
  const openExport=()=>{failed(false);dialog('export')}
  const close=()=>dialog(null)
  const buttons={t,close}
  const last=results[0]
  return <div className="app">
    <header>
      <div className="brand"><svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true"><path d="M15 3H39L32 12H16L12 17H3ZM9 21H31L24 30H2Z"/><path d="M12 14H35L30 20H7ZM8 32H24L20 37H4Z"/></svg><h1>{title}</h1></div>
      <label className="layout"><Grid2X2/><select disabled={busy} aria-label={t('项目布局','Layout')} value={layoutIndex(s,t)} onChange={e=>changeLayout(+e.target.value)}>{layouts(t).map((option,i)=><option key={i} value={i}>{option[3]}</option>)}</select><ChevronDown/></label>
      <div className="seg mode ml-auto">{[false,true].map(v=><button key={String(v)} disabled={busy} aria-pressed={live===v} onClick={()=>mode(v)}><i/>{v?t('实时','LIVE'):t('演示','DEMO')}</button>)}</div>
      <button aria-pressed={english} aria-label="中文 / EN" className="language" disabled={busy} onClick={switchLanguage}><Languages/><span className={!english?'on':''}>中文</span> / <span className={english?'on':''}>EN</span></button>
      <button aria-haspopup="dialog" className="gear" aria-label={t('设置','Settings')} onClick={()=>dialog('settings')}><Gear/></button>
    </header>
    <div className="work">
      <Controls {...{s,t,patch,selected,select,script,setScript,edit,render,busy,cancel,locked,setLocked,portrait,setPortrait,move}}/>
      <Canvas {...{s,t,selected,select,move,render,bubbles,busy,openExport}} toggle={()=>show(!bubbles)} setTitle={title=>patch({title})} dialog={i=>{select(i);dialog('panel')}}/>
      <Pipeline t={t} selectedTheme={s.theme} status={busy?t('生成中','Rendering'):t('已完成','Complete')} single={single} progress={progress} seconds={busy?(live?elapsed:progress/100*duration):last.seconds} results={busy?[{story:s,seconds:duration,english},...results]:results} load={i=>load(preset(t,i))} restore={r=>load(r.story)} open={()=>{load(last.story);openExport()}}/>
    </div>
    <footer><span><i/>{!live?t('演示模式 · 离线可用','Demo mode · Offline'):
      health==='mock'?t('本地桥接 · 模拟','Local bridge · Simulator'):
      health==='proxy'?t('本地桥接 · 代理','Local bridge · Proxy'):
      health==='offline'?t('本地桥接 · 离线','Local bridge · Offline'):t('本地桥接 · 待连接','Local bridge · Pending')}</span>
      <a href="https://github.com/HVision-NKU/StoryDiffusion" target="_blank" rel="noreferrer" title={t('由 StoryDiffusion 提供技术支持（https://github.com/HVision-NKU/StoryDiffusion）\n根据 Apache 许可证 2.0 版授权。\n桌面工作室界面及桥接层 © SuperAI Studio。','Powered by StoryDiffusion (https://github.com/HVision-NKU/StoryDiffusion)\nLicensed under the Apache License, Version 2.0.\nDesktop Studio UI & Bridge Layer © SuperAI Studio.')}>{t('技术支持：','Powered by ')}HVision-NKU/StoryDiffusion (Apache-2.0)</a><span>© SuperAI Studio</span>
    </footer>
    {modal==='settings'&&<Settings {...buttons} value={config} save={v=>{save(v);close();notify(true)}}/>}
    {modal==='live'&&<Modal {...buttons} title={t('实时生成未完成','Live render interrupted')}><p className="muted mb-5">{t('请检查分镜参数和本地桥接服务后重试，或返回演示模式。','Check your storyboard and local bridge, then retry or return to Demo.')}<br/>{bridge}</p><button className="primary w-full" onClick={()=>{mode(false);close()}}><Unplug/>{t('返回演示模式','Back to Demo')}</button></Modal>}
    {modal==='panel'&&<Modal {...buttons} title={`${t('编辑分镜','Edit panel')} ${number(selected+1)}`}>
      <div className="preview solo"><Page s={{...s,columns:1,panels:[s.panels[selected]]}} t={t} bubbles/></div>
      <PanelFields p={s.panels[selected]} t={t} edit={edit}/><div className="flex justify-between mt-5"><button disabled={busy} onClick={()=>render(selected)}><RefreshCw/>{t('重新生成此格','Regenerate panel')}</button><button className="primary" onClick={close}><Check/>{t('完成','Done')}</button></div>
    </Modal>}
    {modal==='export'&&<Modal {...buttons} title={t('导出预览','Export preview')}>
      <div className="preview"><Page s={s} t={t} bubbles={bubbles}/></div>
      <div className="seg formats">{[Image,FileText,FileJson].map((Icon,i)=>{const key=['png','pdf','json'][i];return <button key={key} aria-pressed={format===key} onClick={()=>choose(key)}><Icon/>{['PNG','PDF','JSON'][i]}</button>})}</div>
      <button className="primary w-full" disabled={saving} onClick={async()=>{savingFile(true);try{await savePage(s,format,bubbles);close()}catch{failed(true)}finally{savingFile(false)}}}><Download/>{saving?t('导出中…','Exporting…'):t('下载','Download')} {format.toUpperCase()}</button>
      {error&&<p role="alert">{t('导出失败，请重试。','Export failed. Please retry.')}</p>}
    </Modal>}
    {saved&&<div className="toast" role="status"><Check/>{t('设置已保存','Settings saved')}</div>}
  </div>
}
