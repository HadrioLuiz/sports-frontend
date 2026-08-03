export type ClientRole = 'broadcaster' | 'viewer' | 'camera'

export interface SignalingMessage {
  type: string
  client_id?: string
  message?: string
  role?: ClientRole
  room?: string
  total_clients?: number
  from?: string
  target?: string
  sdp?: string
  candidate?: RTCIceCandidateInit
  name?: string
  content?: string
  data?: unknown
  peers?: Array<{ id: string; role: ClientRole; name: string }>
}

export interface OutgoingMessage {
  type: string
  [key: string]: unknown
}

export interface WebRTCOfferMessage extends SignalingMessage {
  type: 'webrtc-offer'
  from: string
  target: string
  sdp: string
}

export interface WebRTCAnswerMessage extends SignalingMessage {
  type: 'webrtc-answer'
  from: string
  target: string
  sdp: string
}

export interface WebRTCIceMessage extends SignalingMessage {
  type: 'webrtc-ice'
  from: string
  target: string
  candidate: RTCIceCandidateInit
}

export interface CameraInfo {
  id: string
  name: string
  stream: MediaStream | null
  status: 'connecting' | 'connected' | 'disconnected'
  enabled: boolean
}