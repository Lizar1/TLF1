import { useEffect, useState } from "react"

// Width of an element in pixels, kept up to date when it resizes. Use the returned callback as `ref`.
export function useElementWidth() {
  const [node, setNode] = useState(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    if (!node) return undefined
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])

  return [setNode, width]
}
