import { useState } from 'react'

function App() {
  const [apiBase] = useState(() => import.meta.env.VITE_API_BASE_URL ?? '')

  return (
    <div className="min-h-svh bg-emerald-950 text-emerald-50 flex flex-col items-center justify-center gap-6">
      <h1 className="text-4xl font-bold tracking-tight">Poker Playground</h1>
      <p className="text-emerald-300">扑克游戏集合 · 第一阶段框架搭建中</p>
      <div className="flex gap-4">
        <div className="rounded-xl border border-emerald-700 bg-emerald-900 px-6 py-4">
          <div className="text-lg font-semibold">21 点</div>
          <div className="text-sm text-emerald-400">开发中</div>
        </div>
        <div className="rounded-xl border border-emerald-700 bg-emerald-900 px-6 py-4">
          <div className="text-lg font-semibold">跑得快</div>
          <div className="text-sm text-emerald-400">计划中</div>
        </div>
      </div>
      <p className="text-xs text-emerald-600">API: {apiBase || '未配置'}</p>
    </div>
  )
}

export default App
