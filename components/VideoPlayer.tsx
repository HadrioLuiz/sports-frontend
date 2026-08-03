'use client'

import { useEffect, useRef } from 'react'

interface VideoPlayerProps {
  stream: MediaStream | null
  className?: string
  muted?: boolean
  autoPlay?: boolean
  playsInline?: boolean
  onLoad?: () => void
}

export default function VideoPlayer({
  stream,
  className = '',
  muted = true,
  autoPlay = true,
  playsInline = true,
  onLoad,
}: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (!stream) {
      if (video.srcObject) {
        video.srcObject = null
      }
      return
    }

    if (video.srcObject !== stream) {
      video.srcObject = stream

      const attemptPlay = () => {
        if (!autoPlay) return
        
        const playPromise = video.play()
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              console.log('✅ Vídeo reproduzindo')
              if (onLoad) onLoad()
            })
            .catch(error => {
              if (error.name === 'AbortError') {
                console.log('🔄 Reprodução interrompida, será reiniciada')
                return
              }
              console.warn('⚠️ Erro ao reproduzir:', error.name, error.message)
            })
        }
      }

      if (video.readyState >= 2) {
        attemptPlay()
      } else {
        const handleLoaded = () => {
          attemptPlay()
          video.removeEventListener('loadedmetadata', handleLoaded)
        }
        video.addEventListener('loadedmetadata', handleLoaded)
        
        return () => {
          video.removeEventListener('loadedmetadata', handleLoaded)
        }
      }
    }

    if (video.paused && video.srcObject) {
      video.play().catch(() => {})
    }

  }, [stream, autoPlay, onLoad])

  return (
    <video
      ref={videoRef}
      className={`w-full h-full object-cover ${className}`}
      autoPlay={false}
      muted={muted}
      playsInline={playsInline}
    />
  )
}