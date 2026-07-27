import React, { useEffect, useState } from "react";

export default function PulileNewsSplashV2({ onFinish }) {
  const fullText = "PulileNews";
  const [typed, setTyped] = useState("");

  useEffect(() => {
    let i = 0;
    const startDelay = setTimeout(() => {
      const iv = setInterval(() => {
        i += 1;
        setTyped(fullText.slice(0, i));
        if (i >= fullText.length) clearInterval(iv);
      }, 75);
    }, 950);
    return () => clearTimeout(startDelay);
  }, []);

  useEffect(() => {
    const finishTimer = setTimeout(() => {
      onFinish?.();
    }, 3800);
    return () => clearTimeout(finishTimer);
  }, [onFinish]);

  return (
    <div className="pn2-splash">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;800&display=swap');

        .pn2-splash {
          --forest: #004D99;
          --forest-dark: #003D7A;
          --deep-blue: #1f4e89;
          --cream: #fbfaf6;
          --gold: #d8c874;

          position: relative;
          width: 100%;
          height: 100vh;
          min-height: 560px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          background: var(--cream);
          overflow: hidden;
          font-family: 'Poppins', 'Segoe UI', sans-serif;
        }

        /* diagonal wipe that reveals the page on load */
        .pn2-wipe {
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, var(--forest) 0%, var(--deep-blue) 100%);
          transform-origin: top left;
          animation: pn2-wipe-out 0.9s cubic-bezier(.6,0,.2,1) 0.05s forwards;
          z-index: 5;
        }
        @keyframes pn2-wipe-out {
          0% { clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%); }
          100% { clip-path: polygon(0 0, 0 0, 0 100%, 0 100%); }
        }

        /* soft grid texture, faint, like newsprint */
        .pn2-grid {
          position: absolute;
          inset: 0;
          background-image:
            linear-gradient(rgba(0,77,153,0.05) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0,77,153,0.05) 1px, transparent 1px);
          background-size: 28px 28px;
          opacity: 0;
          animation: pn2-fade 1s ease-out 0.8s forwards;
        }
        @keyframes pn2-fade { to { opacity: 1; } }

        .pn2-stage {
          position: relative;
          width: 176px;
          height: 176px;
        }

        /* ring pops in with elastic bounce, slightly after wipe clears */
        .pn2-ring {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          border: 9px solid var(--forest);
          opacity: 0;
          transform: scale(0);
          animation: pn2-pop 0.7s cubic-bezier(.34,1.56,.64,1) 0.55s forwards;
        }
        @keyframes pn2-pop {
          0% { opacity: 0; transform: scale(0); }
          60% { opacity: 1; transform: scale(1.12); }
          100% { opacity: 1; transform: scale(1); }
        }

        /* wing pieces fly in from opposite corners and rotate into place */
        .pn2-piece {
          position: absolute;
          inset: 0;
          opacity: 0;
        }
        .pn2-piece.green {
          animation: pn2-fly-green 0.85s cubic-bezier(.2,.8,.2,1) 0.85s forwards;
        }
        .pn2-piece.blue {
          animation: pn2-fly-blue 0.85s cubic-bezier(.2,.8,.2,1) 1.0s forwards;
        }
        @keyframes pn2-fly-green {
          0% { opacity: 0; transform: translate(-140px,-120px) rotate(-70deg) scale(0.5); }
          70% { opacity: 1; }
          100% { opacity: 1; transform: translate(0,0) rotate(0) scale(1); }
        }
        @keyframes pn2-fly-blue {
          0% { opacity: 0; transform: translate(140px,120px) rotate(70deg) scale(0.5); }
          70% { opacity: 1; }
          100% { opacity: 1; transform: translate(0,0) rotate(0) scale(1); }
        }

        /* quick shimmer sweep across the assembled mark */
        .pn2-shine {
          position: absolute;
          inset: -10%;
          background: linear-gradient(115deg, transparent 40%, rgba(255,255,255,0.75) 50%, transparent 60%);
          transform: translateX(-120%);
          animation: pn2-shine-sweep 0.7s ease-out 1.55s forwards;
          mix-blend-mode: screen;
          pointer-events: none;
        }
        @keyframes pn2-shine-sweep {
          to { transform: translateX(120%); }
        }

        /* idle loop once assembled: slow rotation glow ring */
        .pn2-orbit {
          position: absolute;
          inset: -22px;
          border-radius: 50%;
          border: 1px dashed rgba(31,78,137,0.35);
          opacity: 0;
          animation: pn2-fade 0.6s ease-out 1.7s forwards, pn2-spin 12s linear 1.7s infinite;
        }
        @keyframes pn2-spin {
          to { transform: rotate(360deg); }
        }

        .pn2-wordmark {
          margin-top: 34px;
          font-size: 30px;
          font-weight: 800;
          letter-spacing: 0.5px;
          color: var(--forest-dark);
          min-height: 40px;
          display: flex;
          align-items: center;
        }
        .pn2-cursor {
          display: inline-block;
          width: 3px;
          height: 26px;
          background: var(--deep-blue);
          margin-left: 4px;
          animation: pn2-blink 0.8s steps(1) infinite;
        }
        @keyframes pn2-blink {
          50% { opacity: 0; }
        }

        .pn2-tagline {
          margin-top: 10px;
          font-size: 12.5px;
          font-weight: 500;
          letter-spacing: 2.5px;
          text-transform: uppercase;
          color: var(--deep-blue);
          opacity: 0;
          animation: pn2-fade 0.5s ease-out 2.3s forwards;
        }

        /* ticker-style loading bar instead of dots */
        .pn2-bar-track {
          position: absolute;
          bottom: 54px;
          width: 140px;
          height: 3px;
          background: rgba(0,77,153,0.15);
          border-radius: 2px;
          overflow: hidden;
          opacity: 0;
          animation: pn2-fade 0.4s ease-out 2.5s forwards;
        }
        .pn2-bar-fill {
          position: absolute;
          left: -40%;
          width: 40%;
          height: 100%;
          background: linear-gradient(90deg, var(--forest), var(--deep-blue));
          border-radius: 2px;
          animation: pn2-bar-run 1.1s ease-in-out 2.5s infinite;
        }
        @keyframes pn2-bar-run {
          0% { left: -40%; }
          100% { left: 100%; }
        }

        @media (prefers-reduced-motion: reduce) {
          .pn2-splash *, .pn2-splash *::before, .pn2-splash *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
          }
          .pn2-wipe { display: none; }
          .pn2-piece, .pn2-ring, .pn2-grid, .pn2-tagline, .pn2-bar-track { opacity: 1 !important; transform: none !important; }
        }
      `}</style>

      <div className="pn2-wipe" />
      <div className="pn2-grid" />

      <div className="pn2-stage">
        <div className="pn2-orbit" />
        <div className="pn2-ring" />

        <div className="pn2-piece green">
          <svg viewBox="0 0 200 200" width="176" height="176">
            <path
              d="M100,42 C72,56 58,90 71,127 C80,152 100,163 100,163
                 C100,138 96,100 100,72 C102,58 100,48 100,42 Z"
              fill="#004D99"
            />
          </svg>
        </div>

        <div className="pn2-piece blue">
          <svg viewBox="0 0 200 200" width="176" height="176">
            <path
              d="M100,163 C128,149 142,115 129,78 C120,53 100,42 100,42
                 C100,67 104,105 100,133 C98,148 100,158 100,163 Z"
              fill="#1f4e89"
            />
          </svg>
        </div>

        <div className="pn2-shine" />
      </div>

      <div className="pn2-wordmark" aria-label="PulileNews">
        {typed}
        <span className="pn2-cursor" />
      </div>

      <div className="pn2-tagline">Totoong balita, bawat araw</div>

      <div className="pn2-bar-track">
        <div className="pn2-bar-fill" />
      </div>
    </div>
  );
}
