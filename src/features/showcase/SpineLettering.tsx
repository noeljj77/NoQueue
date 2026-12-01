import type { Spine } from './showcase'
import { showsBoth } from './spineStyle'

export function SpineLettering({ spine }: { spine: Spine }) {
  const { title, originalTitle, language, lettering } = spine
  const original = originalTitle && <span lang={language ?? undefined}>{originalTitle}</span>
  return (
    <span className="case-lettering font-display">
      {/* Found by its title whatever the spine says. */}
      {lettering === 'original' && original && <span className="sr-only">{title} </span>}
      {lettering === 'original' && original ? original : title}
      {showsBoth(spine) && <span className="case-original">{original}</span>}
    </span>
  )
}

/** The poster, with the title behind it for when it's missing. */
export function SpinePoster({ spine }: { spine: Spine }) {
  return (
    <span className="case-poster block">
      <span aria-hidden className="font-display block p-4 text-left text-lg leading-tight">
        {spine.title}
      </span>
      {spine.posterUrl && (
        <img
          src={spine.posterUrl}
          alt=""
          draggable={false}
          loading="lazy"
          onError={(e) => {
            e.currentTarget.hidden = true
          }}
        />
      )}
    </span>
  )
}
