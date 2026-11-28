
import { useEffect, useState } from 'react'
import { Search, Heart, AlertTriangle, CheckCircle2, LoaderCircle } from 'lucide-react'

function Poses() {
  const [searchQuery, setSearchQuery] = useState('')
  const [difficulty, setDifficulty] = useState('ALL')
  const [poses, setPoses] = useState([])
  const [favorites, setFavorites] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadPoses() {
      setLoading(true)
      try {
        const params = new URLSearchParams()
        if (searchQuery.trim()) params.set('q', searchQuery.trim())
        if (difficulty !== 'ALL') params.set('difficulty', difficulty)

        const response = await fetch(`/api/poses?${params.toString()}`, {
          signal: controller.signal,
        })
        if (!response.ok) throw new Error('Failed to load poses.')
        const data = await response.json()
        setPoses(data.poses || [])
        setError('')
      } catch (err) {
        if (err.name !== 'AbortError') setError(err.message)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadPoses()
    return () => controller.abort()
  }, [searchQuery, difficulty])

  function toggleFavorite(id) {
    setFavorites((previous) => ({ ...previous, [id]: !previous[id] }))
  }

  return (
    <div className="space-y-7">
      <header>
        <p className="text-xs font-bold tracking-widest text-[#78947a]">LEARN & EXPLORE</p>
        <h1 className="text-3xl font-bold text-[#354d39] mt-2">Asana & Pose Library</h1>
        <p className="text-sm text-gray-500 mt-2">Explore yoga postures, anatomical benefits and contraindications.</p>
      </header>

      <section className="bg-white border border-[#e6ebe3] rounded-2xl p-4 flex flex-col sm:flex-row gap-4">
        <div className="flex items-center gap-3 flex-1">
          <Search size={18} className="text-gray-400" />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search English or Sanskrit pose name..."
            className="w-full outline-none text-sm"
          />
        </div>
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className="rounded-xl border border-[#e0e7dd] p-3 text-sm bg-white">
          <option value="ALL">All Levels</option>
          <option value="BEGINNER">Beginner</option>
          <option value="INTERMEDIATE">Intermediate</option>
          <option value="ADVANCED">Advanced</option>
        </select>
      </section>

      {error && <p className="rounded-xl bg-red-50 text-red-700 p-3 text-sm">{error}</p>}

      {loading ? (
        <div className="py-16 flex justify-center text-gray-400"><LoaderCircle className="animate-spin" /></div>
      ) : poses.length === 0 ? (
        <div className="bg-white border border-[#e6ebe3] rounded-3xl py-16 text-center">
          <Search size={30} className="mx-auto text-gray-300" />
          <h2 className="font-semibold text-[#354d39] mt-3">No poses found</h2>
          <p className="text-sm text-gray-500 mt-1">Pose information will appear when the pose API is connected.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {poses.map((pose) => (
            <article key={pose.id} id={pose.slug} className="bg-white border border-[#e6ebe3] rounded-3xl overflow-hidden">
              <div className="relative aspect-video bg-[#edf3e9]">
                {pose.imageUrl && <img src={pose.imageUrl} alt={pose.englishName} className="w-full h-full object-cover" />}
                <button onClick={() => toggleFavorite(pose.id)} aria-label="Toggle favourite" className={`absolute top-3 right-3 rounded-full p-3 ${favorites[pose.id] ? 'bg-rose-500 text-white' : 'bg-black/50 text-white'}`}>
                  <Heart size={17} fill={favorites[pose.id] ? 'currentColor' : 'none'} />
                </button>
                <span className="absolute bottom-3 left-3 rounded-full bg-black/70 text-white text-xs px-3 py-1">{pose.difficulty}</span>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-[#354d39]">{pose.englishName}</h2>
                  {pose.sanskritName && <p className="italic text-sm text-[#78947a] mt-1">{pose.sanskritName}</p>}
                  <p className="text-sm text-gray-500 mt-3">{pose.description}</p>
                </div>

                {pose.benefits?.length > 0 && (
                  <div className="border-t border-[#edf0eb] pt-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Anatomical Benefits</p>
                    <ul className="space-y-2">
                      {pose.benefits.map((benefit, index) => (
                        <li key={index} className="flex items-start gap-2 text-sm text-gray-600">
                          <CheckCircle2 size={15} className="text-[#78947a] mt-0.5 shrink-0" />{benefit}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {pose.contraindications?.length > 0 && (
                  <div className="rounded-xl bg-rose-50 border border-rose-100 p-3 flex gap-2 text-sm text-rose-700">
                    <AlertTriangle size={17} className="shrink-0" />
                    <div><strong className="block text-xs uppercase mb-1">Contraindications</strong>{pose.contraindications.join(', ')}</div>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

export default Poses
