import { useEffect, useState } from 'react'
import { registerSW } from 'virtual:pwa-register'

export function UpdateNotice() {
  const [ready, setReady] = useState(false)
  const [update, setUpdate] = useState<(() => void) | null>(null)

  useEffect(() => {
    const apply = registerSW({
      immediate: true,
      onNeedRefresh() {
        setUpdate(() => () => {
          apply(true)
        })
        setReady(true)
      },
    })
  }, [])

  if (!ready || !update) return null

  return (
    <div className="pwa-toast" role="status">
      <span>UPDATE READY</span>
      <button type="button" onClick={() => update()}>
        RELOAD
      </button>
    </div>
  )
}
