import { useEffect, useRef, useState } from 'react';

export default function VideoGallerySection({ videos = [] }) {
  const availableVideos = videos.filter((video) => video.videoUrl);
  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const videoRefs = useRef([]);
  const galleryRef = useRef(null);

  useEffect(() => {
    const activeVideo = videoRefs.current[activeIndex];
    if (!activeVideo) return;

    activeVideo.play().catch((error) => {
      console.error('Could not start storefront gallery video:', error);
    });
  }, [activeIndex, availableVideos.length]);

  if (!availableVideos.length) return null;

  const moveToVideo = (nextIndex) => {
    const wrappedIndex = (nextIndex + availableVideos.length) % availableVideos.length;
    videoRefs.current[activeIndex]?.pause();
    setActiveIndex(wrappedIndex);
    const galleryTrack = galleryRef.current;
    const nextCard = galleryTrack?.children[wrappedIndex];
    if (galleryTrack && nextCard) {
      galleryTrack.scrollTo({
        left: nextCard.offsetLeft - galleryTrack.offsetLeft
          - (galleryTrack.clientWidth - nextCard.clientWidth) / 2,
        behavior: 'smooth'
      });
    }
  };

  return (
    <section className="video-gallery-section" aria-label="Kyando videos">
      <div className="video-gallery-heading">
        <div>
          <span className="section-kicker">A little more Kyando</span>
          <h2>Moments made to move with you.</h2>
        </div>
        <div className="video-gallery-controls">
          <span aria-live="polite">{activeIndex + 1} / {availableVideos.length}</span>
          <button
            type="button"
            onClick={() => setMuted((current) => !current)}
            aria-label={muted ? 'Turn video sound on' : 'Turn video sound off'}
            aria-pressed={!muted}
          >
            {muted ? 'Sound off' : 'Sound on'}
          </button>
          <button
            type="button"
            onClick={() => moveToVideo(activeIndex - 1)}
            aria-label="Previous video"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => moveToVideo(activeIndex + 1)}
            aria-label="Next video"
          >
            ›
          </button>
        </div>
      </div>
      <div className="video-gallery-track" ref={galleryRef}>
        {availableVideos.map((video, index) => (
          <article
            className={`video-gallery-card${index === activeIndex ? ' is-active' : ''}`}
            key={video.slot}
          >
            <video
              ref={(element) => { videoRefs.current[index] = element; }}
              src={video.videoUrl}
              autoPlay={index === activeIndex}
              muted={muted || index !== activeIndex}
              playsInline
              preload={index === activeIndex ? 'auto' : 'metadata'}
              controls={index === activeIndex}
              controlsList="nodownload"
              aria-label={`Kyando video ${video.slot}`}
              onClick={() => {
                setMuted(false);
                const clickedVideo = videoRefs.current[index];
                if (clickedVideo) clickedVideo.muted = false;

                if (index !== activeIndex) {
                  moveToVideo(index);
                  clickedVideo?.play().catch((error) => {
                    console.error('Could not start storefront gallery video:', error);
                  });
                }
              }}
              onEnded={() => {
                if (index === activeIndex) moveToVideo(activeIndex + 1);
              }}
            />
          </article>
        ))}
      </div>
    </section>
  );
}
