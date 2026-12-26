import { useState } from 'react'
import { Aperture, Brush, Camera, Check, ChevronDown, Clapperboard, Dices, Fingerprint, GripVertical, LockKeyhole, LockKeyholeOpen, RefreshCw, ScanFace, SlidersHorizontal, Sparkles, Square, UserRound, X } from 'lucide-react'
import { art, filters, number, shots, styleLabels, styles, type Story, type T, type Panel } from './story'

export function Range({label,value,min,max,step=1,onChange}:{label:string;value:number;min:number;max:number;step?:number;onChange:(n:number)=>void}){
  return <label className="range"><span>{label}</span><input aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(e.target.valueAsNumber)} style={{background:`linear-gradient(to right,var(--track) ${(value-min)*100/(max-min)}%, #343843 0)`}}/><output>{value.toFixed(step<1?2:0)}</output></label>
}
export function PanelFields({p,t,edit}:{p:Panel;t:T;edit:(v:Partial<Panel>)=>void}){
  return <div className="fields">
    <label>{t('场景提示词','Scene prompt')}<textarea rows={2} value={p.scenePrompt} onChange={e=>edit({scenePrompt:e.target.value})}/></label>
    <label>{t('对白 / 旁白','Dialogue / caption')}<input value={p.dialogueCaption} maxLength={48} onChange={e=>edit({dialogueCaption:e.target.value})}/></label>
    <div className="flex gap-2">
      <select aria-label={t('镜头','Shot')} value={p.cameraShot} onChange={e=>edit({cameraShot:e.target.value as Panel['cameraShot']})}>{Object.entries(shots(t)).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select>
      <select aria-label={t('文字样式','Text style')} value={+p.caption} onChange={e=>edit({caption:!!+e.target.value})}><option value="0">{t('气泡','Bubble')}</option><option value="1">{t('旁白','Caption')}</option></select>
      <select aria-label={t('位置','Position')} value={p.position} onChange={e=>edit({position:+e.target.value})}>{[t('左上','Top left'),t('右上','Top right'),t('左下','Lower left'),t('右下','Lower right')].map((label,i)=><option key={i} value={i}>{label}</option>)}</select>
    </div>
  </div>
}
export function Controls({t,s,patch,selected,select,script,setScript,edit,render,busy,cancel,locked,setLocked,portrait,setPortrait,move}:{t:T;s:Story;patch:(v:Partial<Story>)=>void;selected:number;select:(i:number)=>void;script:boolean;setScript:(v:boolean)=>void;edit:(v:Partial<Panel>)=>void;render:(i?:number)=>void;busy:boolean;cancel:()=>void;locked:boolean;setLocked:(v:boolean)=>void;portrait:string;setPortrait:(v:string)=>void;move:(i:number,j:number)=>void}){
  const [advanced,setAdvanced]=useState(false)
  const [drag,setDrag]=useState(-1)
  const idLabel=t('参考帧数','ID length')
  return <aside className="left pane">
    <nav className="tabs" aria-label={t('工作台视图','Workbench views')}><button aria-pressed={!script} onClick={()=>setScript(false)}><UserRound/>{t('角色设定','Character')}</button><button aria-pressed={script} onClick={()=>setScript(true)}><Clapperboard/>{t('分镜脚本','Storyboard')}</button></nav>
    <div className="scroll" ref={node=>{if(node)node.inert=busy}}>
      {!script?<>
        <section>
          <h3><ScanFace/>{t('角色一致性','Character ID')}<span className="tag ml-auto"><LockKeyhole/>{t('身份锁定','ID locked')}</span></h3>
          <div className="profile">
            <label className="avatar" title={t('上传参考图 · PhotoMaker','Upload reference · PhotoMaker')}>
              <img src={portrait||art(s.theme,5)} alt={t('角色参考图','Character reference')}/><span><Camera size={14}/></span>
              <input aria-label={t('上传参考图','Upload reference')} className="sr-only" type="file" accept="image/*" onChange={e=>{const file=e.target.files?.[0];if(file){const reader=new FileReader();reader.onload=()=>setPortrait(String(reader.result));reader.readAsDataURL(file)}e.target.value=''}}/>
            </label>
            <div className="min-w-0">
              <label className="heroName">[<input aria-label={t('角色标签','Character tag')} value={s.characterTag} maxLength={18} style={{width:`${Math.max(s.characterTag.length,1)}ch`}} onChange={e=>{const tag=e.target.value.replace(/[\[\]]/g,'');patch({characterTag:tag,panels:s.panels.map(p=>({...p,scenePrompt:p.scenePrompt.replaceAll(`[${s.characterTag}]`,`[${tag}]`)}))})}}/>]</label>
              <textarea aria-label={t('角色描述','Character prompt')} value={s.characterPrompt} rows={3} onChange={e=>patch({characterPrompt:e.target.value})}/>
            </div>
          </div>
          {portrait&&<button className="muted mt-2" onClick={()=>setPortrait('')}><X/>{t('移除参考图','Remove reference')}</button>}
          <div className="idrow"><span>{idLabel}</span><div className="seg flex-1">{[1,2,3,4].map(n=><button aria-label={`${idLabel} ${n}`} key={n} aria-pressed={s.idLength===n} onClick={()=>patch({idLength:n})}>{n}</button>)}</div></div>
          {(['sa32','sa64'] as const).map(key=><Range key={key} label={key.toUpperCase()} value={s[key]} min={0} max={1} step={.01} onChange={n=>patch({[key]:n})}/>)}
        </section>
        <section><h3><Brush/>{t('绘画风格','Art style')}</h3><div className="styles">
          {styleLabels(t).map((label,i)=><button key={i} aria-pressed={styles[i]===s.styleName} onClick={()=>patch({styleName:styles[i]})}>
            <img src={art([0,0,1,2,1,2][i],[5,1,4,2,6,5][i])} alt="" style={{filter:filters[i]}}/><span>{label}</span>{styles[i]===s.styleName&&<Check/>}
          </button>)}
        </div></section>
      </>:<section>
        <h3><Aperture/>{t('分镜编辑','Edit panels')}<small className="ml-auto muted">{s.panels.length} {t('格','panels')}</small></h3>
        {s.panels.map((p,i)=><div className={'scene '+(selected===i?'chosen':'')} key={p.id} onDragOver={e=>e.preventDefault()} onDrop={()=>{if(drag>=0)move(drag,i)}}>
          <button className="w-full" draggable onDragStart={()=>setDrag(i)} onDragEnd={()=>setDrag(-1)} onClick={()=>select(i)}><GripVertical/>{number(i+1)}<img className="w-12 h-9 rounded object-cover" src={p.imageUrl??art(s.theme,p.art)} alt=""/><span className="truncate">{p.scenePrompt}</span></button>
          {selected===i&&<><PanelFields p={p} t={t} edit={edit}/><button className="mt-3 text-lime" disabled={busy} onClick={()=>render(i)}><RefreshCw/>{t('重新生成此格','Regenerate panel')}</button></>}
        </div>)}
      </section>}
      <section className="advanced"><button className="w-full" aria-expanded={advanced} onClick={()=>setAdvanced(!advanced)}><SlidersHorizontal/>{t('生成参数','Generation settings')}<ChevronDown className={'ml-auto '+(advanced?'rotate-180':'')}/></button>
        {advanced&&<div className="mt-5">
          <Range label={t('推理步数','Steps')} value={s.numSteps} min={15} max={50} onChange={numSteps=>patch({numSteps})}/>
          <Range label={t('引导强度','Guidance')} value={s.guidanceScale} min={1} max={15} step={.5} onChange={guidanceScale=>patch({guidanceScale})}/>
          <label>{t('反向提示词','Negative prompt')}<input value={s.negativePrompt} onChange={e=>patch({negativePrompt:e.target.value})}/></label>
        </div>}
        <div className="seed"><Fingerprint/>{t('种子','Seed')}<input aria-label={t('种子','Seed')} type="number" min={0} value={s.seed} onChange={e=>patch({seed:Math.max(0,Math.floor(+e.target.value))})}/><button aria-label={t('随机种子','Random seed')} onClick={()=>patch({seed:Math.floor(Math.random()*1e8)})}><Dices/></button><button aria-label={t('锁定种子','Lock seed')} onClick={()=>setLocked(!locked)} aria-pressed={locked}>{locked?<LockKeyhole/>:<LockKeyholeOpen/>}</button></div>
      </section>
    </div>
    <div className="cta"><button className="primary w-full" onClick={()=>busy?cancel():render()}>{busy?<><Square/>{t('停止生成','Stop generation')}</>:<><Sparkles/>{t('生成漫画','Generate comic')}</>}</button></div>
  </aside>
}
