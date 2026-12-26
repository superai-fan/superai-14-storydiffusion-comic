import { Activity, ArrowUpRight, Check, ChevronRight, Circle, History, Layers3, LoaderCircle, RotateCcw, Timer } from 'lucide-react'
import { art, number, preset, type T, type Story } from './story'
export interface Result {story:Story; english:boolean; seconds:number; single?:number}
export function Pipeline({t,progress,seconds,results,load,selectedTheme,single,restore,open,status}:{t:T;progress:number;seconds:number;results:Result[];load:(n:number)=>void;selectedTheme:number;single?:number;restore:(result:Result)=>void;open:()=>void;status:string}){
  const done=progress===100
  const stages=[t('角色身份锁定','ID lock'),t('一致性自注意力','Consistent self-attention'),t('分镜降噪','Panel denoise'),t('气泡排版','Bubble typeset'),t('页面合成','Page composite')]
  const bounds=[0,10,35,80,90,100]
  const result=results[0].story
  const completed=done?results:results.slice(1)
  return <aside className="right pane scroll">
    <section>
      <h3><Activity/>{t('渲染队列','Render queue')}<span className="ml-auto muted font-normal text-xs"><i className={done?'ready':'working'}/>{status}</span></h3>
      <button className="output" onClick={open} disabled={!done}>
        <img src={result.panels[single??0]?.imageUrl??art(result.theme,result.panels[single??0]?.art??1)} alt=""/>
        <span className="text-left flex-1 truncate"><b>{result.title}</b><small>{single==null?`${result.panels.length} ${t('格漫画','panels')}`:`${t('分镜','Panel')} ${number(single+1)}`}<span className="mx-2">·</span><Timer/> {seconds.toFixed(1)}s</small></span>
        <strong>{progress}%</strong>
      </button>
      <progress aria-label={t('渲染进度','Render progress')} max="100" value={progress}/>
      <ol>{stages.map((stage,i)=>{
        const finished=progress>=bounds[i+1],current=!finished&&progress>=bounds[i]
        return <li key={stage} className={finished?'finished':current?'current':''}>
          {finished?<Check/>:current?<LoaderCircle className="animate-spin"/>:<Circle/>}{stage}
          <span className="ml-auto">{finished?`${(seconds*(bounds[i+1]-bounds[i])/Math.max(progress,1)).toFixed(1)}s`:current?'…':'—'}</span>
        </li>
      })}</ol>
    </section>
    <section><h3><Layers3/>{t('故事预设','Story presets')}</h3>
      {[0,1,2].map(i=>{const sample=preset(t,i);return <button key={i} disabled={!done} className="preset" onClick={()=>load(i)} aria-pressed={i===selectedTheme}>
        <img src={art(i,[1,4,2][i])} alt="" style={{filter:i===2?'hue-rotate(-44deg) saturate(1.6)':''}}/>
        <span>{sample.title}<small>{[t('科幻','Sci-fi'),t('日常','Slice of life'),t('赛博朋克','Cyberpunk')][i]} · {sample.panels.length} {t('格','panels')}</small></span><ChevronRight className="ml-auto"/>
      </button>})}
    </section>
    <section><h3><History/>{t('种子历史','Seed history')}<small className="ml-auto muted">{number(completed.length)}</small></h3>
      {completed.map((r,i)=><button key={i} className="history" disabled={!done} onClick={()=>restore(r)} title={t('还原结果','Restore render')}><RotateCcw/>#{r.story.seed}<span className="ml-auto truncate">{r.story.title}</span><ArrowUpRight/></button>)}
    </section>
  </aside>
}
