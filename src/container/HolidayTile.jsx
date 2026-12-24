import { useState } from "react";

/* How each symbol moves. The motion of a holiday is chosen in holidayArt.js. */
const MOTION = {
  turn: "animate-[holiday-turn_4.5s_ease-in-out_infinite]",
  sway: "origin-bottom animate-[holiday-sway_3.6s_ease-in-out_infinite]",
  fly: "animate-[holiday-fly_4s_ease-in-out_infinite]",
  wave: "origin-[12%_50%] animate-[holiday-wave_2.8s_ease-in-out_infinite]",
  flicker:
    "origin-[50%_90%] animate-[holiday-flicker_1.7s_ease-in-out_infinite]",
  burst:
    "animate-[holiday-burst_2.6s_cubic-bezier(0.16,1,0.3,1)_infinite]",
  bloom: "animate-[holiday-bloom_5s_ease-in-out_infinite]",
};

const PARTICLE = {
  spark:
    "bg-[#fff6c9] shadow-[0_0_4px_1px_var(--holiday-glow)] animate-[holiday-spark_2.8s_ease-in-out_infinite]",
  snow: "bg-white animate-[holiday-snow_4s_linear_infinite]",
};

/* Around the edges, so particles do not cover the date or the name. */
const PARTICLE_SPOTS = [
  { left: "82%", top: "28%", animationDelay: "-1.1s" },
  { left: "8%", top: "62%", animationDelay: "-2.3s" },
  { left: "90%", top: "58%", animationDelay: "-3.1s" },
  { left: "74%", top: "8%", animationDelay: "-1.8s" },
  { left: "14%", top: "34%", animationDelay: "0s" },
];

/* Only transform and opacity move, so the calendar stays smooth. */
const KEYFRAMES = `
@keyframes holiday-turn {
  0%, 100% { transform: translateY(1px) rotateY(-24deg); }
  50% { transform: translateY(-1.5px) rotateY(24deg) scale(1.05); }
}
@keyframes holiday-sway {
  0%, 100% { transform: rotate(-4deg) rotateY(-14deg); }
  50% { transform: rotate(4deg) rotateY(14deg) scale(1.04); }
}
@keyframes holiday-fly {
  0%, 100% { transform: translate(-3px, -1px) rotate(-9deg) scale(0.96); }
  35% { transform: translate(2px, -3px) rotate(5deg) scale(1.04); }
  70% { transform: translate(3px, -1px) rotate(10deg); }
}
@keyframes holiday-wave {
  0%, 100% { transform: rotateY(-20deg) skewY(-4deg); }
  50% { transform: rotateY(16deg) skewY(4deg); }
}
@keyframes holiday-flicker {
  0%, 100% { transform: scale(1, 0.94) rotate(-1deg); }
  30% { transform: scale(1.03, 1.02) rotate(1.5deg); }
  55% { transform: scale(0.98, 0.97) rotate(-1.5deg); }
  78% { transform: scale(1.02, 1.01) rotate(1deg); }
}
@keyframes holiday-burst {
  0%, 100% { opacity: 0.45; transform: scale(0.5) rotate(-12deg); }
  30%, 72% { opacity: 1; }
  72% { transform: scale(1.06) rotate(4deg); }
}
@keyframes holiday-bloom {
  0%, 100% { transform: rotate(-14deg) scale(0.94); }
  50% { transform: rotate(14deg) scale(1.06); }
}
@keyframes holiday-photo {
  0%, 100% { transform: scale(1.58); }
  50% { transform: scale(1.7); }
}
@keyframes holiday-glow {
  0%, 100% { opacity: 0.35; transform: scale(0.85); }
  50% { opacity: 0.8; transform: scale(1.12); }
}
@keyframes holiday-shine {
  0%, 55% { transform: translateX(-100%); }
  85%, 100% { transform: translateX(100%); }
}
@keyframes holiday-spark {
  0%, 100% { opacity: 0; transform: scale(0.3); }
  50% { opacity: 1; transform: scale(1.1); }
}
@keyframes holiday-snow {
  0% { opacity: 0; transform: translate(0, 0); }
  12%, 70% { opacity: 0.95; }
  50% { transform: translate(3px, 26px); }
  100% { opacity: 0; transform: translate(-2px, 52px); }
}
`;

/*
  Animated picture for a public holiday. It fills the calendar cell it is in.
  art comes from getHolidayArt() in holidayArt.js.
*/
function HolidayTile({ day, art }) {
  const [failedPhoto, setFailedPhoto] = useState(null);

  // If the photo cannot load, the drawn symbol is shown instead.
  const photo = art.photo !== failedPhoto ? art.photo : null;
  const particle = PARTICLE[art.particles];

  return (
    <div
      style={{ background: art.background, "--holiday-glow": art.glow }}
      className="
        absolute -inset-px isolate overflow-hidden rounded-[inherit]
        flex flex-col items-center
        px-px pt-[3px] pb-0.5 sm:px-0.5 sm:pt-[5px] sm:pb-1
        text-white
        shadow-[inset_0_1px_0_rgb(255_255_255/0.45),inset_0_0_0_1px_rgb(255_255_255/0.14),inset_0_-14px_12px_-4px_rgb(0_0_0/0.42),0_4px_10px_-3px_rgb(15_23_42/0.45)]
        transition-[translate,scale] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]
        hover:-translate-y-0.5 hover:scale-106
        motion-reduce:transition-none motion-reduce:**:animate-none
      "
    >
      {/* One shared copy in the page head, however many holidays are shown */}
      <style href="holiday-tile" precedence="default">
        {KEYFRAMES}
      </style>

      {photo ? (
        <span className="absolute inset-0">
          {/* Position and zoom keep the face in ganesh.jpg in the middle */}
          <img
            src={photo}
            alt=""
            onError={() => setFailedPhoto(photo)}
            className="
              size-full object-cover object-[60%_36%]
              origin-[88%_8%] transform-[scale(1.6)]
              animate-[holiday-photo_7s_ease-in-out_infinite]
            "
          />

          {/* Darker top and bottom, so the text stays readable */}
          <span className="absolute inset-0 bg-[linear-gradient(rgb(0_0_0/0.75),rgb(0_0_0/0.5)_24%,transparent_38%,transparent_66%,rgb(0_0_0/0.72)_84%,rgb(0_0_0/0.85))]" />
        </span>
      ) : (
        <span
          className="
            absolute top-1/2 left-1/2 -mt-[26px] -ml-[26px] size-[52px]
            rounded-full opacity-60
            bg-[radial-gradient(circle,var(--holiday-glow)_0%,transparent_68%)]
            animate-[holiday-glow_2.6s_ease-in-out_infinite]
          "
        />
      )}

      {particle &&
        PARTICLE_SPOTS.map((spot) => (
          <span
            key={spot.left}
            style={art.particles === "snow" ? { ...spot, top: -4 } : spot}
            className={`absolute size-[2.5px] rounded-full opacity-0 ${particle}`}
          />
        ))}

      <span className="relative z-2 font-bold text-shadow-[0_1px_2px_rgb(0_0_0/0.55)]">
        {day}
      </span>

      <span className="relative z-1 min-h-0 w-full flex-1 perspective-[160px] sm:mt-0.5 sm:mb-px">
        {!photo && (
          <img
            src={art.emblem}
            alt=""
            className={`block size-full object-contain ${MOTION[art.motion]}`}
          />
        )}
      </span>

      <span
        className="
          relative z-2 max-w-full truncate font-semibold
          text-[7px] leading-[9px] sm:text-[8px] sm:leading-[10px]
          text-shadow-[0_1px_2px_rgb(0_0_0/0.55)]
        "
      >
        {art.label}
      </span>

      {/* Light that sweeps across the tile */}
      <span
        className="
          absolute inset-0 z-1 transform-[translateX(-100%)]
          bg-[linear-gradient(110deg,transparent_38%,rgb(255_255_255/0.38)_50%,transparent_62%)]
          animate-[holiday-shine_5s_ease-in-out_infinite]
        "
      />
    </div>
  );
}

export default HolidayTile;
