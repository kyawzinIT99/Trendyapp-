import { useEffect } from 'react';
import { Award, X } from 'lucide-react';
import { artThumbnail } from './pageRenderer.js';
import { computeBadges, listPaintedGallery, readArtistProgress } from './artistProgress.js';
import './art-joy.css';

export default function ArtistGalleryModal({ open, language = 'en', onClose, onSelectPicture }) {
  const my = language === 'my';

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const progress = readArtistProgress();
  const painted = listPaintedGallery();
  const badges = computeBadges(progress, painted.length);
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="joy-backdrop" role="dialog" aria-modal="true" aria-label="My Art Gallery & Badges" onClick={onClose}>
      <div className="joy-modal" onClick={(e) => e.stopPropagation()}>
        <div className="joy-head">
          <h3><Award size={19} /> {my ? 'ကျွန်ုပ်၏ ပန်းချီပြခန်းနှင့် ဆုတံဆိပ်များ' : 'My Art Gallery & Badges'}</h3>
          <button type="button" className="joy-close" onClick={onClose} aria-label="Close gallery">
            <X size={18} />
          </button>
        </div>

        <div className="ag-stats">
          <div className="ag-stat">
            <strong>{progress.streakDays || 0}</strong>
            <small>{my ? 'ရက်ဆက် Streak' : 'Day Streak 🔥'}</small>
          </div>
          <div className="ag-stat">
            <strong>{painted.length}</strong>
            <small>{my ? 'ဆွဲထားသောပုံ' : 'Pictures Painted'}</small>
          </div>
          <div className="ag-stat">
            <strong>{unlockedCount}/{badges.length}</strong>
            <small>{my ? 'ဆုတံဆိပ်များ' : 'Badges Unlocked'}</small>
          </div>
        </div>

        <p className="ag-section-label">{my ? 'စုဆောင်းရရှိသော ဆုတံဆိပ်များ' : 'Collectible Artist Badges'}</p>
        <div className="ag-badges">
          {badges.map((b) => (
            <div key={b.id} className={`ag-badge ${b.unlocked ? 'is-unlocked' : ''}`}>
              <span>{b.emoji}</span>
              <strong>{my ? b.my : b.title}</strong>
              <small>{b.desc}</small>
            </div>
          ))}
        </div>

        <p className="ag-section-label">{my ? 'သင် ဆေးခြယ်ထားသော ပုံများ' : 'Your Saved Drawings (On Device)'}</p>
        {painted.length === 0 ? (
          <p className="ag-empty">
            {my
              ? 'ပထမဆုံး ပုံတစ်ပုံ ဆေးခြယ်လိုက်တာနဲ့ ဒီပြခန်းထဲမှာ ပေါ်လာပါမည်!'
              : 'Paint any picture to start your private on-device art gallery!'}
          </p>
        ) : (
          <div className="ag-grid">
            {painted.map((pic) => (
              <button
                key={pic.artId}
                type="button"
                className="ag-card"
                onClick={() => {
                  onSelectPicture?.(pic);
                  onClose?.();
                }}
              >
                <img src={artThumbnail(pic.artId)} alt={pic.en} loading="lazy" />
                <span>{my ? pic.my : pic.en}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
