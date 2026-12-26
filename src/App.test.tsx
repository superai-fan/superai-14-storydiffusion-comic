import {afterEach,describe,expect,it,vi} from 'vitest'
import {act,cleanup,fireEvent,render,screen,within} from '@testing-library/react'
import App from './App'

afterEach(()=>{cleanup();vi.useRealTimers()})
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}))
describe('StoryComic Studio',()=>{
  it('switches 中文 / EN including the story and back',()=>{
    render(<App/>);click('中文 / EN')
    expect(screen.getByRole('heading',{name:'SuperAI StoryComic Studio'})).toBeTruthy()
    expect(screen.getByText('That light…')).toBeTruthy()
    click('中文 / EN');expect(screen.getByText('那道光……')).toBeTruthy()
  })
  it('switches storyboard and character views and edits dialogue',()=>{
    render(<App/>);click('分镜脚本')
    fireEvent.change(screen.getByLabelText('对白 / 旁白'),{target:{value:'你好！'}})
    click('角色设定');expect(screen.getByLabelText('角色描述')).toBeTruthy();expect(screen.getByText('你好！')).toBeTruthy()
  })
  it('runs a demo job through progress and shows all captions in export preview',()=>{
    vi.useFakeTimers();render(<App/>);click('生成漫画')
    const bar=screen.getByRole('progressbar') as HTMLProgressElement
    expect(bar.value).toBe(0)
    act(()=>vi.advanceTimersByTime(2300));expect(bar.value).toBeGreaterThan(0);expect(bar.value).toBeLessThan(100)
    act(()=>vi.advanceTimersByTime(6000));expect(bar.value).toBe(100)
    click('导出');const view=within(screen.getByRole('dialog'))
    expect(view.getByText('一封来自未来的信。')).toBeTruthy()
    expect(view.getAllByRole('button',{name:/分镜 \d/})).toHaveLength(4)
  })
  it('opens and saves all eight empty settings without credentials',()=>{
    render(<App/>);click('设置')
    const inputs=Array.from(screen.getByRole('dialog').querySelectorAll('input'))
    expect(inputs.map(i=>i.value)).toEqual(Array(8).fill(''))
    click('保存设置');expect(screen.queryByRole('dialog')).toBeNull();expect(screen.getByText('设置已保存')).toBeTruthy()
  })
  it('discards unsaved settings on Escape and restores keyboard focus',()=>{
    render(<App/>)
    const gear=screen.getByRole('button',{name:'设置'})
    gear.focus();fireEvent.click(gear)
    const modal=screen.getByRole('dialog',{name:'设置'})
    fireEvent.change(within(modal).getByLabelText('模型名称'),{target:{value:'demo'}})
    fireEvent.keyDown(modal,{key:'Escape'})
    expect([screen.queryByRole('dialog'),document.activeElement]).toEqual([null,gear])
    fireEvent.click(gear)
    expect(Array.from(screen.getByRole('dialog').querySelectorAll('input'),field=>field.value)).toEqual(Array(8).fill(''))
  })
  it('localizes six-panel sample content while preserving user edits',()=>{
    render(<App/>);click('分镜脚本')
    fireEvent.change(screen.getByLabelText('对白 / 旁白'),{target:{value:'My line'}})
    fireEvent.change(screen.getByRole('combobox',{name:'项目布局'}),{target:{value:'1'}})
    click('中文 / EN')
    const panels=within(screen.getByRole('main'))
    expect(panels.getAllByRole('button',{name:/^Panel [0-9]+$/})).toHaveLength(6)
    expect(panels.getAllByRole('button').map(b=>b.textContent)).toEqual(expect.arrayContaining(['My line','We’ll meet again.']))
  })
})
