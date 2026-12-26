import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import App from '../App'
import { bridge } from './index'

afterEach(()=>{cleanup(); vi.unstubAllGlobals()})
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}))

it('drives Live from SSE and renders the returned artifacts without sending editor state',async()=>{
  const fetchMock=vi.fn(async (url:string, _options:RequestInit)=>({
    ok:true, json:async()=>url.endsWith('/health')?{status:'ok',mode:'mock'}:{id:'test'}
  }))
  const close=vi.fn()
  const stream=new EventTarget()
  vi.stubGlobal('fetch',fetchMock)
  vi.stubGlobal('EventSource',class {
    addEventListener=stream.addEventListener.bind(stream)
    close=close
  })
  render(<App/>)
  click('实时')
  await screen.findByText(/本地桥接 · 模拟/)
  click('生成漫画')
  await waitFor(()=>expect(fetchMock).toHaveBeenCalledTimes(2))
  const [url,options]=fetchMock.mock.calls[1]
  expect(url).toBe(bridge+'/api/jobs')
  const request=JSON.parse(String(options.body))
  expect(request.panels[0]).not.toHaveProperty('art')
  expect(request).not.toHaveProperty('theme')
  const send=(type:string,data:object)=>stream.dispatchEvent(new MessageEvent(type,{data:JSON.stringify({id:'test',...data})}))
  act(()=>{send('progress',{progress:52})})
  expect((screen.getByRole('progressbar') as HTMLProgressElement).value).toBe(52)
  const artifacts=request.panels.map((p:{id:string},i:number)=>({panelId:p.id,url:`/api/jobs/test/artifacts/${i}`}))
  await act(async()=>{send('complete',{progress:100,artifacts})})
  expect(close).toHaveBeenCalledOnce()
  const panel=within(screen.getByRole('main')).getByRole('button',{name:'分镜 01'})
  expect(panel.querySelector('img')?.src).toBe(bridge+artifacts[0].url)
  click('生成漫画')
  await waitFor(()=>expect(fetchMock).toHaveBeenCalledTimes(3))
  click('停止生成')
  await waitFor(()=>expect(fetchMock.mock.calls.at(-1)?.[0]).toBe(bridge+'/api/jobs/test/cancel'))
  expect(close).toHaveBeenCalledTimes(2)
})

it('offers offline Demo on a failed submission and never records a simulated Live success',async()=>{
  const fetchMock=vi.fn().mockRejectedValue(new Error('offline'))
  vi.stubGlobal('fetch',fetchMock)
  render(<App/>)
  click('实时')
  await screen.findByText(/本地桥接 · 离线/)
  click('生成漫画')
  await screen.findByRole('dialog')
  click('返回演示模式')
  expect(screen.getByRole('button',{name:'演示'}).getAttribute('aria-pressed')).toBe('true')
  click('生成漫画')
  expect(screen.getByRole('button',{name:'停止生成'})).toBeTruthy()
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
