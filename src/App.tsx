import { Component, useEffect, type ReactNode } from "react"
import { RoomScene } from "./scene/RoomScene.tsx"
import { useTwin } from "./store/twin.ts"
import { TopBar, ViewportChrome } from "./ui/chrome.tsx"
import { SidePanel } from "./ui/side.tsx"

class SceneBoundary extends Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null }

  static getDerivedStateFromError(error: Error) {
    return { message: error.message }
  }

  render() {
    if (this.state.message) {
      return <div className="boot">三维场景启动失败。请使用支持 WebGL 的桌面浏览器刷新。<br />{this.state.message}</div>
    }
    return this.props.children
  }
}

function Hotkeys() {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      const tag = document.activeElement?.tagName
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return
      useTwin.getState().select(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  return null
}

export default function App() {
  return (
    <div className="app">
      <Hotkeys />
      <TopBar />
      <div className="workspace">
        <main className="stage">
          <SceneBoundary>
            <RoomScene />
          </SceneBoundary>
          <ViewportChrome />
        </main>
        <SidePanel />
      </div>
    </div>
  )
}
