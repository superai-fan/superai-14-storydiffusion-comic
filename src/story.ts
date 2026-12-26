import type { ComicGenerationRequest, ComicLayout, StoryPanelInput } from '../bridge/src/contract'
export type { ComicGenerationRequest, ComicLayout, StoryPanelInput } from '../bridge/src/contract'
export type T = (zh:string,en:string)=>string
export type Panel = StoryPanelInput & { art:number; position:number; caption:boolean; revision:number; imageUrl?:string }
export type Story = Omit<ComicGenerationRequest,'panels'> & {panels:Panel[]; theme:number; columns:number}
export const number = (n:number)=> String(n).padStart(2,'0')
const illustrations = import.meta.glob<string>('./art/*.webp', { eager:true, query:'?url', import:'default' })
export const art = (theme:number,n:number)=>illustrations[`./art/${theme}-${n}.webp`]
export const styles = ['Japanese Anime','Comic Book','Watercolor Storybook','Cyberpunk Ink','Ghibli Pastel','Noir Graphic Novel']
export const styleLabels = (t:T)=>[t('日系动漫','Anime'),t('美式漫画','Comic Book'),t('水彩绘本','Watercolor'),t('赛博朋克','Cyberpunk'),t('吉卜力','Ghibli'),t('黑白漫画','Noir')]
export const filters = ['none','saturate(1.55) contrast(1.27) hue-rotate(-13deg)','contrast(.81) brightness(1.24) saturate(.65)','hue-rotate(-53deg) saturate(1.7) contrast(1.15)','sepia(.25) brightness(1.19) saturate(.8)','grayscale(1) contrast(1.5)']
export function visual(s:Story,p:Panel){
  if(p.imageUrl)return {filter:'none',scale:1}
  const f=filters[styles.indexOf(s.styleName)]
  const zoom={wide:1,medium:1.07,closeup:1.13,dramatic:1.04}[p.cameraShot]
  return {filter: f==='none'?`hue-rotate(${p.revision%4*9}deg)`:`${f} hue-rotate(${p.revision%4*9}deg)`,scale:zoom+p.revision%3*.055}
}
export const shots = (t:T)=>({wide:t('远景','Wide'),medium:t('中景','Medium'),closeup:t('特写','Close-up'),dramatic:t('动态','Dramatic')})
export const layouts = (t:T):[ComicLayout,number,number,string][]=>[
  ['grid_2x2',2,4,t('四格漫','Comic')+'  2×2'],['strip_1x4',1,6,t('条漫','Webtoon')+'  1×6'],
  ['strip_1x4',1,4,t('竖版四格','Strip')+'  1×4'],['grid_2x2',3,6,t('六格漫','Comic')+'  3×2'],
  ['book_2page',2,4,t('绘本双页','Storybook')+'  16:9'],['drama_9x16',1,6,t('漫剧分镜','Drama')+'  9:16']]
export function layoutIndex(s:Story,t:T){return layouts(t).findIndex(([l,c,n])=>s.layout===l&&s.columns===c&&n===s.panels.length)}
export function ratio(s:Story){return s.layout==='book_2page'?16/9:s.layout==='drama_9x16'?9/16:1.14}
export function preset(t:T,theme=0,six=theme===1):Story {
  const titles=[t('星轨来信','Letters from Orbit'),t('樱花站台','Sakura Station'),t('霓虹追踪','Neon Pursuit')]
  const prompts=[[
    t('站在天台，流星划过黄昏的城市','On the rooftop, a meteor cuts across the sunset'),t('侧脸特写，眼中映出一道亮光','A glint of light reflected in one eye'),t('伸手接住一架发光的纸飞机','Reaching for a glowing paper plane'),t('望向天际，红色围巾随风飘扬','Facing the sky, red scarf in the wind'),t('闭上眼，听见熟悉的声音','Listening to a familiar voice'),t('在屋顶等待下一颗流星','Waiting for the next shooting star')
  ],[
    t('在樱花树下等待末班车','Waiting for the last train'),t('微风掠过发梢','A breeze through dark hair'),t('转身，望向远方的车站','Turning toward the station'),t('远处传来列车的鸣笛声','A train whistle in the distance'),t('听见熟悉的脚步声','Familiar footsteps approach'),t('站在落樱中等你','Waiting under falling blossoms')
  ],[
    t('俯瞰霓虹都市，追踪神秘信号','Tracking a signal over the city'),t('听见耳机传来杂音','Static in the headphones'),t('收到匿名密信','Intercepting a secret message'),t('在天台锁定目标','Locating the target'),t('回望远方的街道','Looking back at the street'),t('向城市深处出发','Heading downtown')
  ]][theme]
  const dialogue=[
    t('那道光……|是你的信号吗？|一封来自未来的信。|等我！|是你吗？|我们还会再见的。','That light…|Is that you?|A letter from the future.|Wait for me!|Hello?|We’ll meet again.'),
    t('又到春天了。|风好暖。|列车还没到。|要走了吗？|你来了！|一起回家吧。','Spring again.|So warm.|No train yet.|Leaving?|You’re here!|Let’s go home.'),
    t('信号出现了。|听见了吗？|坐标已收到。|出发！|等等……|快跟上。','Signal found.|Hear that?|Coordinates received.|Let’s go!|Wait…|Keep up.')
  ][theme].split('|')
  const angles:Panel['cameraShot'][]=['wide','closeup','dramatic','wide','medium','medium']
  return {title:titles[theme],theme,characterTag:'Hero',characterPrompt:t('黑色短发，蓝色眼睛，红围巾，戴着黑色耳机的少年。','Short black hair, blue eyes, red scarf and black headphones.'),styleName:styles[[0,4,3][theme]],layout:six?'strip_1x4':'grid_2x2',columns:six?1:2,seed:[42851697,3104862,9150226][theme],sa32:.5,sa64:.5,idLength:2,numSteps:35,guidanceScale:5,negativePrompt:'',panels:prompts.slice(0,six?6:4).map((scene,i)=>({id:`panel_${i+1}`,scenePrompt:`[Hero] ${scene}`,dialogueCaption:dialogue[i],cameraShot:angles[i],art:i+1,position:[1,2,3,1,2,0][i],caption:i===2,revision:0}))}
}
// Translate sample content only; keep user-entered text intact.
export function translate(s:Story,from:T,to:T):Story {
  const a=preset(from,s.theme,true),b=preset(to,s.theme,true)
  return {...s,title:s.title===a.title?b.title:s.title, characterPrompt:s.characterPrompt===a.characterPrompt?b.characterPrompt:s.characterPrompt,panels:s.panels.map(p=>{
    const x=a.panels[p.art-1],y=b.panels[p.art-1]
    return {...p,scenePrompt:p.scenePrompt===x.scenePrompt.replace('[Hero]',`[${s.characterTag}]`)?y.scenePrompt.replace('[Hero]',`[${s.characterTag}]`):p.scenePrompt,dialogueCaption:p.dialogueCaption===x.dialogueCaption?y.dialogueCaption:p.dialogueCaption}
  })}
}
export function request(s:Story):ComicGenerationRequest {
  const {theme,columns,panels,...params}=s
  return {...params,panels:panels.map(({id,scenePrompt,dialogueCaption,cameraShot})=>({id,scenePrompt,dialogueCaption,cameraShot}))}
}
