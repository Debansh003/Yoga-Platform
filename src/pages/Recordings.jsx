
import { useEffect, useRef, useState } from 'react'
import { Video, Play, Pause, Clock, Search, CheckCircle2, X, LoaderCircle } from 'lucide-react'
import { api } from '../lib/api'

function Recordings() {
  const [search, setSearch] = useState('')
  const [recordings, setRecordings] = useState([])
  const [selected, setSelected] = useState(null)
  const [speed, setSpeed] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const videoRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadRecordings() {
      setLoading(true)
      try {
        const params = new URLSearchParams()
        if (search.trim()) params.set('q', search.trim())

        const data = await api.get(`/api/recordings?${params.toString()}`, {
          signal: controller.signal,
        })
        setRecordings(data.recordings || [])
        setError('')
      } catch (err) {
        if (err.name !== 'AbortError') setError(err.message)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadRecordings()
    return () => controller.abort()
  }, [search])

  function changeSpeed(value) {
    setSpeed(Number(value))
    if (videoRef.current) videoRef.current.playbackRate = Number(value)
  }

  return (
    <div className="space-y-7">
      <header>
        <p className="text-xs font-bold tracking-widest text-[#78947a]">PRACTICE ON YOUR TIME</p>
        <h1 className="text-3xl font-bold text-[#354d39] mt-2">Class Recordings & Replay</h1>
        <p className="text-sm text-gray-500 mt-2">Revisit your favourite live masterclasses and practise at your own pace.</p>
      </header>

      <div className="bg-white border border-[#e6ebe3] rounded-2xl p-4 flex items-center gap-3">
        <Search size={18} className="text-gray-400" />
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search recordings..." className="flex-1 outline-none text-sm" />
      </div>

      {error && <p className="rounded-xl bg-red-50 text-red-700 p-3 text-sm">{error}</p>}

      {loading ? (
        <div className="py-16 flex justify-center text-gray-400"><LoaderCircle className="animate-spin" /></div>
      ) : recordings.length === 0 ? (
        <div className="bg-white border border-[#e6ebe3] rounded-3xl py-16 text-center">
          <Video size={32} className="mx-auto text-gray-300" />
          <h2 className="font-semibold text-[#354d39] mt-3">No recordings available</h2>
          <p className="text-sm text-gray-500 mt-1">Your available class replays will appear here.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {recordings.map((recording) => (
            <article key={recording.id} className="bg-white border border-[#e6ebe3] rounded-2xl overflow-hidden">
              <div className="relative aspect-video bg-[#edf3e9]">
                {recording.thumbnailUrl && <img src={recording.thumbnailUrl} alt="" className="w-full h-full object-cover" />}
                <button onClick={() => setSelected(recording)} className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-[#58765b] text-white flex items-center justify-center shadow-lg" aria-label={`Play ${recording.title}`}>
                  <Play size={22} fill="currentColor" />
                </button>
                {recording.watched && <span className="absolute top-3 left-3 bg-white text-[#58765b] rounded-full px-3 py-1 text-xs flex items-center gap-1"><CheckCircle2 size={13} /> Watched</span>}
              </div>

              <div className="p-5">
                <h2 className="font-bold text-[#354d39]">{recording.title}</h2>
                <p className="text-xs text-gray-500 mt-2">{recording.instructor || 'Instructor not listed'}</p>
                <div className="flex flex-wrap gap-3 text-xs text-gray-400 mt-4">
                  <span className="flex items-center gap-1"><Clock size={13} />{recording.duration || 'Duration unavailable'}</span>
                  <span>{recording.style || 'Yoga'}</span>
                </div>
                {recording.expiry && <p className="text-xs text-gray-400 mt-3">{recording.expiry}</p>}
              </div>
            </article>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="w-full max-w-5xl bg-white rounded-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4">
              <div>
                <h2 className="font-bold text-[#354d39]">{selected.title}</h2>
                <p className="text-xs text-gray-500 mt-1">{selected.instructor}</p>
              </div>
              <button onClick={() => setSelected(null)} aria-label="Close player"><X /></button>
            </div>

            {selected.videoUrl ? (
              <video ref={videoRef} key={selected.videoUrl} src={selected.videoUrl} controls autoPlay className="w-full max-h-[65vh] bg-black" />
            ) : (
              <div className="aspect-video bg-[#18231b] text-white flex items-center justify-center">Video source unavailable.</div>
            )}

            <div className="p-4 flex items-center gap-3">
              <Pause size={16} className="text-[#78947a]" />
              <label className="text-sm text-gray-600" htmlFor="playback-speed">Playback speed</label>
              <select id="playback-speed" value={speed} onChange={(e) => changeSpeed(e.target.value)} className="border rounded-lg p-2 text-sm">
                <option value="0.5">0.5×</option>
                <option value="0.75">0.75×</option>
                <option value="1">1×</option>
                <option value="1.25">1.25×</option>
                <option value="1.5">1.5×</option>
                <option value="2">2×</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Recordings
