import { useLayoutEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import type { T } from './story'

export const emptySettings = {
  upstreamBaseUrl:'',llmBaseUrl:'',llmApiKey:'',llmModel:'',baiduTtsApiKey:'',baiduTtsSecretKey:'',bytedanceVideoApiKey:'',ocrApiKey:''
}
export type Config = typeof emptySettings
export function Modal({title,close,t,children}:{title:string;close:()=>void;t:T;children:React.ReactNode}){
  const panel=useRef<HTMLElement>(null)
  useLayoutEffect(()=>{
    const opener=document.activeElement
    const background=document.querySelectorAll<HTMLElement>('.app > header, .app > .work, .app > footer')
    background.forEach(el=>{el.inert=true})
    const previous=document.body.style.overflow
    document.body.style.overflow='hidden'
    panel.current?.focus()
    return ()=>{
      background.forEach(el=>{el.inert=false})
      document.body.style.overflow=previous
      if(opener instanceof HTMLElement)opener.focus({preventScroll:true})
    }
  },[])
  function containTab(e:React.KeyboardEvent<HTMLElement>){
    if(e.key!=='Tab')return
    const items=e.currentTarget.querySelectorAll<HTMLElement>('button:enabled,input:enabled,textarea:enabled,select:enabled')
    const first=items[0],last=items[items.length-1]
    if(e.shiftKey && (e.target===first||e.target===panel.current)){
      e.preventDefault();last?.focus()
    }else if(!e.shiftKey && e.target===last){e.preventDefault();first?.focus()}
  }
  return <div className="backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}>
    <section ref={panel} tabIndex={-1} onKeyDown={containTab} role="dialog" aria-modal="true" aria-label={title} className="modal">
      <div className="flex justify-between items-center mb-5"><h2>{title}</h2><button aria-label={t('关闭','Close')} onClick={close}><X size={19}/></button></div>
      {children}
    </section>
  </div>
}
export function Settings({t,value,save,close}:{t:T;value:Config;save:(v:Config)=>void;close:()=>void}){
  const [draft,set]=useState(value)
  const labels:Config={upstreamBaseUrl:t('本地上游地址','Local upstream URL'),llmBaseUrl:t('OpenAI 兼容地址','OpenAI-compatible Base URL'),llmApiKey:t('OpenAI API 密钥','OpenAI API Key'),llmModel:t('模型名称','Model name'),baiduTtsApiKey:t('百度语音 API 密钥','Baidu TTS API Key'),baiduTtsSecretKey:t('百度语音私密密钥','Baidu TTS Secret Key'),bytedanceVideoApiKey:t('字节视频 API 密钥','ByteDance Video API Key'),ocrApiKey:t('OCR API 密钥','OCR API Key')}
  return <Modal t={t} title={t('设置','Settings')} close={close}>
    <form onSubmit={e=>{e.preventDefault();save(draft)}}>
      <div className="grid grid-cols-2 gap-4">
        {(Object.keys(value) as (keyof Config)[]).map(key=><label key={key} className={key.endsWith('Url')?'col-span-2':''}>{labels[key]}
          <input name={key} type={key.endsWith('Key')?'password':'text'} autoComplete="off" placeholder={key==='upstreamBaseUrl'?'http://127.0.0.1:7860':key==='llmBaseUrl'?'https://…/v1':t('选填','Optional')} value={draft[key]} onChange={e=>set({...draft,[key]:e.target.value})}/>
        </label>)}
      </div>
      <p className="muted my-5">{t('仅保存在当前会话中。演示模式无需配置。','Session only. No configuration needed in Demo mode.')}</p>
      <button className="primary w-full">{t('保存设置','Save settings')}</button>
    </form>
  </Modal>
}
