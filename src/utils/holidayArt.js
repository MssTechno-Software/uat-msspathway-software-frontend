/*
  Holiday tiles for the calendar.

  getHolidayArt("Christmass") -> label, colours, symbol, photo and movement of
  the Christmas tile. HolidayTile.jsx shows it.

  - Spelling mistakes and double letters still find the right holiday.
  - A name that matches no holiday returns null, and the day stays plain blue.
  - To use a real photo, put the file in public/holidays and add
    photo: "/holidays/<file>" to that entry in ART.
*/

/* ---------- Drawing helpers (every emblem is a 100 x 100 square) ---------- */

/*
  3D look: the blurred outline of a shape is used as its height, then lit from
  the top left. "dome" is for large smooth shapes, "puff" for medium ones and
  "bead" for small details.
*/
const lighting = (id, softness, height, shadow = softness) =>
  `<filter id="${id}" x="-30%" y="-30%" width="160%" height="170%" color-interpolation-filters="sRGB">` +
  `<feGaussianBlur in="SourceAlpha" stdDeviation="${softness}" result="h"/>` +
  `<feDiffuseLighting in="h" surfaceScale="${height}" diffuseConstant="1.22" lighting-color="#fff" result="d"><feDistantLight azimuth="235" elevation="54"/></feDiffuseLighting>` +
  `<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1=".86" k2=".16" result="c"/>` +
  `<feSpecularLighting in="h" surfaceScale="${height}" specularConstant=".85" specularExponent="24" lighting-color="#fff" result="s"><feDistantLight azimuth="235" elevation="48"/></feSpecularLighting>` +
  `<feComposite in="c" in2="s" operator="arithmetic" k2="1" k3=".75" result="l"/>` +
  `<feComposite in="l" in2="SourceAlpha" operator="in" result="o"/>` +
  `<feDropShadow in="o" dx="${shadow * 0.35}" dy="${shadow * 0.9}" stdDeviation="${shadow * 0.7}" flood-color="#0B0620" flood-opacity=".42"/>` +
  `</filter>`;

const LIGHTING =
  lighting("dome", 7, 15, 3) + lighting("puff", 3, 5) + lighting("bead", 1.3, 2.4);

const dome = (content) => `<g filter="url(#dome)">${content}</g>`;
const puff = (content) => `<g filter="url(#puff)">${content}</g>`;
const bead = (content) => `<g filter="url(#bead)">${content}</g>`;

const emblem = (content, defs = "") =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>${LIGHTING}${defs}</defs>${content}</svg>`
  )}`;

const gradient = (id, from, to) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;

const glow = (id, color, opacity = 0.6) =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;

// Shapes placed evenly around a centre point.
const ring = (count, cx, cy, shape, offset = 0) =>
  Array.from(
    { length: count },
    (_, index) =>
      `<g transform="rotate(${offset + (360 / count) * index} ${cx} ${cy})">${shape}</g>`
  ).join("");

const petals = (count, distance, rx, ry, color, offset = 0) =>
  ring(
    count,
    50,
    50,
    `<ellipse cx="50" cy="${50 - distance}" rx="${rx}" ry="${ry}" fill="${color}"/>`,
    offset
  );

const firework = (cx, cy, inner, outer, count, color, width) =>
  ring(
    count,
    cx,
    cy,
    `<path d="M${cx} ${cy - inner}V${cy - outer}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`
  );

const ball = (cx, cy, r, color) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;

const star = (cx, cy, size, color) =>
  `<path transform="translate(${cx} ${cy}) scale(${size})" d="M0-1 .26-.36.95-.31.42.14.59.81 0 .45-.59.81-.42.14-.95-.31-.26-.36z" fill="${color}" stroke="${color}" stroke-width=".3" stroke-linejoin="round"/>`;

/* ---------- Emblems ---------- */

const christmasTree = () => {
  const tier = (top, bottom, half, color) =>
    puff(
      `<path d="M50 ${top}L${50 + half} ${bottom}Q50 ${bottom + 9} ${50 - half} ${bottom}z" fill="${color}" stroke="${color}" stroke-width="7" stroke-linejoin="round"/>`
    );

  return emblem(
    `<circle cx="50" cy="24" r="24" fill="url(#g)"/>` +
      puff(`<rect x="42" y="80" width="16" height="17" rx="4" fill="#B9713C"/>`) +
      tier(50, 80, 32, "#1FA85A") +
      tier(34, 59, 25, "#2FC26C") +
      tier(20, 39, 17, "#4ADB83") +
      bead(
        ball(41, 55, 4.6, "#FF4D55") +
          ball(59, 52, 4.2, "#FFC62E") +
          ball(31, 77, 5, "#FFC62E") +
          ball(51, 75, 5, "#F4F7FF") +
          ball(70, 77, 5, "#FF4D55")
      ) +
      puff(star(50, 15, 12, "#FFC21F")),
    glow("g", "#FFE27A", 0.7)
  );
};

const fireworks = () =>
  emblem(
    `<circle cx="42" cy="42" r="42" fill="url(#g)"/>` +
      bead(
        firework(42, 42, 13, 32, 12, "#FFC21F", 6.5) +
          ring(12, 42, 42, ball(42, 2, 3, "#FFE9A3"), 15) +
          firework(80, 76, 6, 16, 8, "#38D6FF", 5.5) +
          firework(83, 19, 4, 12, 7, "#FF6DB6", 5)
      ) +
      puff(ball(42, 42, 8, "#FFF3C4")),
    glow("g", "#FFD84D", 0.5)
  );

const diya = () =>
  emblem(
    `<circle cx="50" cy="36" r="36" fill="url(#g)"/>` +
      dome(
        `<path d="M6 60c0 25 18 37 44 37s44-12 44-37z" fill="#E8683A"/>`
      ) +
      `<ellipse cx="50" cy="60" rx="43" ry="9" fill="#8A3014"/><ellipse cx="50" cy="61.500" rx="35" ry="5.500" fill="#FFB53D"/>` +
      bead(
        ball(26, 78, 4.4, "#FFD257") +
          ball(50, 84, 4.8, "#FFD257") +
          ball(74, 78, 4.4, "#FFD257")
      ) +
      `<path d="M50 3c12 17 18 26 18 37a18 18 0 0 1-36 0C32 29 38 20 50 3z" fill="url(#f)"/>` +
      `<path d="M50 24c6 9 10 13 10 20a10 10 0 0 1-20 0c0-7 4-11 10-20z" fill="url(#i)"/>`,
    glow("g", "#FFB53D", 0.85) +
      gradient("f", "#FFDF4A", "#FF7A1A") +
      gradient("i", "#FFF7C2", "#FFFFFF")
  );

const indianFlag = () => {
  const band = (y, color) =>
    `<path d="M15 ${y}c26-11 50 11 78 0v18.500c-28 11-52-11-78 0z" fill="${color}"/>`;

  return emblem(
    puff(
      `<rect x="6" y="8" width="8" height="90" rx="4" fill="#E9D3A4"/>` +
        ball(10, 8, 7, "#FFC21F")
    ) +
      puff(band(17, "#FF9226") + band(35, "#FBFBFD") + band(53, "#169A3B")) +
      `<circle cx="54" cy="44" r="7.600" fill="none" stroke="#1B3FA0" stroke-width="2.200"/>` +
      ring(
        12,
        54,
        44,
        `<path d="M54 44v-7" stroke="#1B3FA0" stroke-width="1"/>`
      ) +
      `<path d="M15 17c26-11 50 11 78 0v54.500c-28 11-52-11-78 0z" fill="url(#w)"/>`,
    `<linearGradient id="w"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset=".28" stop-color="#fff" stop-opacity=".3"/><stop offset=".64" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity=".2"/></linearGradient>`
  );
};

const kite = () =>
  emblem(
    bead(
      `<path d="M41 70c-14 6 4 14-9 19-7 3-14 0-18 7" fill="none" stroke="#fff" stroke-width="3.600" stroke-linecap="round"/>` +
        `<path d="M25 78l14 12M39 78l-11 14" stroke="#FFD02E" stroke-width="7" stroke-linecap="round"/>`
    ) +
      `<g transform="rotate(22 56 40)">` +
      puff(`<path d="M55 3v34H21z" fill="#FFD02E"/>`) +
      puff(`<path d="M57 3v34h34z" fill="#FF5C9A"/>`) +
      puff(`<path d="M21 39h34v38z" fill="#2FD6C6"/>`) +
      puff(`<path d="M91 39H57v38z" fill="#F7F4FF"/>`) +
      `</g>`
  );

const kalash = () => {
  const leaf = (angle, color) =>
    puff(
      `<path transform="rotate(${angle} 50 52)" d="M50 52c-12-12-11-27 0-39 11 12 12 27 0 39z" fill="${color}"/>`
    );

  return emblem(
    leaf(-78, "#57C94F") +
      leaf(78, "#57C94F") +
      leaf(-42, "#86E067") +
      leaf(42, "#86E067") +
      dome(
        `<path d="M50 3c13 8 17 19 16 28-1 11-8 16-16 16s-15-5-16-16C33 22 37 11 50 3z" fill="#B87746"/>`
      ) +
      dome(
        `<path d="M50 48c27 0 38 13 38 27 0 15-15 22-38 22s-38-7-38-22c0-14 11-27 38-27z" fill="#FFC02E"/>`
      ) +
      puff(`<rect x="27" y="43" width="46" height="10" rx="5" fill="#FFD45C"/>`) +
      `<path d="M14 72c22 7 50 7 72 0" fill="none" stroke="#D7263D" stroke-width="5"/>` +
      bead(ball(50, 77, 7, "#E8304A") + ball(50, 77, 2.6, "#fff"))
  );
};

const crescent = () =>
  emblem(
    `<circle cx="48" cy="50" r="48" fill="url(#g)"/>` +
      dome(
        `<path d="M58 9a43 43 0 1 0 33 57A36 36 0 0 1 58 9z" fill="#FFCB45"/>`
      ) +
      puff(star(75, 35, 15, "#FFE08A")),
    glow("g", "#FFE9A3", 0.4)
  );

const bowAndArrow = () =>
  emblem(
    `<circle cx="50" cy="50" r="48" fill="url(#g)"/>` +
      `<g transform="rotate(-38 50 50)" fill="none" stroke-linecap="round" stroke-linejoin="round">` +
      `<path d="M36 6L22 50l14 44" stroke="#FFF6DC" stroke-width="2.600"/>` +
      puff(
        `<path d="M36 6c10 2 12 12 21 21 9 8 11 15 11 23s-2 15-11 23c-9 9-11 19-21 21" stroke="#FFC02E" stroke-width="10"/>`
      ) +
      bead(
        `<path d="M20 50h62" stroke="#fff" stroke-width="6"/><path d="M80 39l17 11-17 11z" fill="#fff" stroke="#fff" stroke-width="4"/>` +
          `<path d="M20 50l-10-8M20 50l-10 8M29 50l-10-8M29 50l-10 8" stroke="#FFE08A" stroke-width="5"/>`
      ) +
      `</g>`,
    glow("g", "#FFE08A", 0.45)
  );

// Trident shared by Dussehra (gold) and Maha Shivaratri (silver, with damaru).
const trident = (color, extra = "") =>
  emblem(
    `<circle cx="50" cy="38" r="38" fill="url(#g)"/>` +
      puff(
        `<path d="M50 24v71M22 22c-4 25 8 35 28 35s32-10 28-35" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round"/>` +
          `<path d="M50 3l10 24H40zM20 5l11 21-19 1zM80 5l8 22-19-1z" fill="${color}" stroke="${color}" stroke-width="4" stroke-linejoin="round"/>`
      ) +
      extra,
    glow("g", color, 0.4)
  );

const damaru = () =>
  puff(
    `<path d="M33 61h34L55 74l12 13H33l12-13z" fill="#FF9A2E" stroke="#FF9A2E" stroke-width="5" stroke-linejoin="round"/>`
  ) + bead(`<rect x="41" y="70" width="18" height="8" rx="4" fill="#C43D1B"/>`);

const glasses = () =>
  emblem(
    `<g fill="url(#l)"><circle cx="27" cy="29" r="19"/><circle cx="73" cy="29" r="19"/></g>` +
      puff(
        `<g fill="none" stroke="#FFE3AE" stroke-width="7.500" stroke-linecap="round"><circle cx="27" cy="29" r="19"/><circle cx="73" cy="29" r="19"/><path d="M45 26c3-4 7-4 10 0"/></g>`
      ) +
      // Charkha (spinning wheel)
      puff(
        `<g fill="none" stroke="#E9A95B" stroke-linecap="round"><circle cx="50" cy="75" r="19" stroke-width="6"/><g stroke-width="3.400">${ring(8, 50, 75, '<path d="M50 75V58"/>')}</g></g>` +
          ball(50, 75, 5.5, "#FFE3AE")
      ),
    `<linearGradient id="l" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".65"/><stop offset=".55" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".3"/></linearGradient>`
  );

// Plate of coloured powders (gulal).
const colourPowders = () => {
  const heap = (cx, base, half, height, color) =>
    dome(
      `<path d="M${cx - half} ${base}C${cx - half * 0.55} ${base - height * 0.5} ${cx - half * 0.45} ${base - height} ${cx} ${base - height}S${cx + half * 0.55} ${base - height * 0.5} ${cx + half} ${base}Q${cx} ${base + 9} ${cx - half} ${base}z" fill="${color}"/>`
    );

  return emblem(
    puff('<ellipse cx="50" cy="76" rx="47" ry="18" fill="#FFC02E"/>') +
      '<ellipse cx="50" cy="73" rx="39" ry="12" fill="#A8580C"/>' +
      heap(50, 66, 21, 42, "#FFD21F") +
      heap(28, 74, 20, 34, "#FF3D8B") +
      heap(72, 74, 20, 34, "#1FC8E6") +
      heap(50, 80, 19, 27, "#4FDB52") +
      bead(
        ball(26, 24, 4.6, "#FF6DA8") +
          ball(74, 22, 4.6, "#4FDDF2") +
          ball(50, 11, 5, "#FFE04D") +
          ball(38, 14, 2.6, "#6FEA72") +
          ball(64, 12, 2.6, "#FF6DA8") +
          ball(14, 34, 2.8, "#FFE04D") +
          ball(87, 35, 2.8, "#6FEA72")
      )
  );
};

// Krishna's flute and peacock feather.
const peacockFeather = () => {
  const barbs = [-1, 1]
    .flatMap((side) =>
      [0, 1, 2, 3, 4, 5].map(
        (index) =>
          `<path d="M50 ${68 - index * 9}q${side * 16}-3 ${side * (22 + Math.min(index, 3) * 2.5 - Math.max(index - 3, 0) * 5)}-${15 + index * 1.5}"/>`
      )
    )
    .join("");

  return emblem(
    `<g transform="rotate(-30 50 82)">${puff('<rect x="2" y="77" width="96" height="11" rx="5.500" fill="#F2A93B"/>')}<g fill="#6B3208"><circle cx="30" cy="82" r="2.200"/><circle cx="42" cy="82" r="2.200"/><circle cx="54" cy="82" r="2.200"/><circle cx="66" cy="82" r="2.200"/></g></g>` +
      '<g transform="rotate(14 50 50)">' +
      puff(
        `<g fill="none" stroke="#7ADB5C" stroke-width="6" stroke-linecap="round"><path d="M50 60v36"/>${barbs}</g>`
      ) +
      puff(
        '<path d="M50 72C28 56 25 40 28 28 32 12 41 5 50 1c9 4 18 11 22 27 3 12 0 28-22 44z" fill="#1FA06A"/>'
      ) +
      puff('<ellipse cx="50" cy="33" rx="17" ry="20" fill="#FFC62E"/>') +
      puff('<ellipse cx="50" cy="35" rx="12.500" ry="14.500" fill="#19C9D6"/>') +
      bead(
        '<path d="M50 47c-8-5-10-10-9-14 1-5 6-5 9-1 3-4 8-4 9 1 1 4-1 9-9 14z" fill="#2338B8"/>'
      ) +
      "</g>"
  );
};

const cross = () =>
  emblem(
    `<circle cx="50" cy="42" r="42" fill="url(#g)"/>` +
      puff(
        `<path d="M41 9a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v18h16a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H59v46a5 5 0 0 1-5 5h-8a5 5 0 0 1-5-5V45H25a5 5 0 0 1-5-5v-8a5 5 0 0 1 5-5h16z" fill="#FBEBD0"/>`
      ),
    glow("g", "#FFE9C7", 0.55)
  );

const hardHat = () =>
  emblem(
    dome(
      `<path d="M13 72V62a37 37 0 0 1 74 0v10z" fill="#FFBE1F"/>`
    ) +
      puff(
        `<path d="M40 60V21a7 7 0 0 1 7-7h6a7 7 0 0 1 7 7v39z" fill="#FFD95C"/>`
      ) +
      puff(`<rect x="3" y="64" width="94" height="17" rx="8.500" fill="#FFC930"/>`)
  );

const rakhi = () =>
  emblem(
    bead(
      `<path d="M2 43c20 5 30 5 48 5s28 0 48-5M2 57c20-5 30-5 48-5s28 0 48 5" fill="none" stroke="#FFC62E" stroke-width="6" stroke-linecap="round"/>`
    ) +
      puff(petals(10, 26, 9.5, 11, "#FFBE2E")) +
      puff(petals(10, 17, 8, 10, "#FF6A4D", 18)) +
      puff(ball(50, 50, 14, "#FFF1D0")) +
      bead(petals(7, 9, 3, 3, "#E0245E") + ball(50, 50, 4.6, "#E0245E"))
  );

const flower = () =>
  emblem(
    puff(petals(12, 34, 11, 13, "#FF7F1A")) +
      puff(petals(10, 23, 10, 12, "#FFAE1F", 18)) +
      puff(petals(8, 13, 8.5, 9.5, "#FFD640")) +
      puff(ball(50, 50, 9, "#F0592A"))
  );

const lotus = () => {
  const petal = (angle, color) =>
    puff(
      `<path transform="rotate(${angle} 50 82)" d="M50 82c-16-16-16-38 0-57 16 19 16 41 0 57z" fill="${color}"/>`
    );

  return emblem(
    petal(-58, "#EF6FA6") +
      petal(58, "#EF6FA6") +
      petal(-30, "#FF9CC4") +
      petal(30, "#FF9CC4") +
      petal(0, "#FFD3E4") +
      puff(
        '<path d="M22 86c16 6 40 6 56 0" fill="none" stroke="#7FDCA0" stroke-width="8" stroke-linecap="round"/>'
      )
  );
};

/* ---------- Tiles ---------- */

/*
  colors:    tile gradient, dark enough for white text
  glow:      light behind the symbol
  motion:    turn (default), sway, fly, wave, flicker, burst or bloom
  particles: spark (default), snow or none
  The movements are in container/HolidayTile.jsx.
*/
const ART = {
  christmas: {
    colors: ["#0E2A5C", "#2563A8"],
    glow: "#8FD3FF",
    motion: "sway",
    particles: "snow",
    emblem: christmasTree(),
  },
  newYear: {
    colors: ["#1E1147", "#7A1FA2"],
    glow: "#FF9BF0",
    motion: "burst",
    emblem: fireworks(),
  },
  diwali: {
    colors: ["#2A0F4F", "#8E2461"],
    glow: "#FFB347",
    motion: "flicker",
    emblem: diya(),
  },
  flag: {
    colors: ["#0B3F8A", "#1E6FC2"],
    glow: "#BFE3FF",
    motion: "wave",
    emblem: indianFlag(),
  },
  sankranti: {
    colors: ["#6B2A8C", "#C93A3A"],
    glow: "#FFB88A",
    motion: "fly",
    emblem: kite(),
  },
  ugadi: {
    colors: ["#0F5A35", "#23803F"],
    glow: "#D9F58A",
    emblem: kalash(),
  },
  crescent: {
    colors: ["#04343C", "#0F766E"],
    glow: "#FFE28A",
    motion: "sway",
    emblem: crescent(),
  },
  ramaNavami: {
    colors: ["#9A2F0B", "#C2500A"],
    glow: "#FFD27A",
    emblem: bowAndArrow(),
  },
  vinayaka: {
    colors: ["#8A2C0D", "#B8500F"],
    glow: "#FFC44D",
    motion: "bloom",
    emblem: flower(),
    photo: "/holidays/ganesh.jpg",
  },
  dussehra: {
    colors: ["#7F1020", "#C62828"],
    glow: "#FFC04D",
    emblem: trident("#FFC62E"),
  },
  shivaratri: {
    colors: ["#1B1A4B", "#4338A8"],
    glow: "#A9B8FF",
    emblem: trident("#DCE4FF", damaru()),
  },
  janmashtami: {
    colors: ["#0A3A66", "#0E6F8C"],
    glow: "#7FF0D8",
    motion: "sway",
    emblem: peacockFeather(),
  },
  holi: {
    colors: ["#5B21B6", "#C81E74"],
    glow: "#FF9AD5",
    emblem: colourPowders(),
  },
  gandhi: {
    colors: ["#5C3D1E", "#8A6030"],
    glow: "#FFDFA6",
    emblem: glasses(),
  },
  cross: {
    colors: ["#362A52", "#6A558F"],
    glow: "#FFE9C7",
    particles: "none",
    emblem: cross(),
  },
  labour: {
    colors: ["#17324F", "#2C658F"],
    glow: "#FFDD80",
    motion: "sway",
    emblem: hardHat(),
  },
  rakhi: {
    colors: ["#7D1445", "#C2204F"],
    glow: "#FFC27A",
    motion: "bloom",
    emblem: rakhi(),
  },
  flower: {
    colors: ["#3B1C7A", "#7C3AC4"],
    glow: "#FFB84D",
    motion: "bloom",
    emblem: flower(),
  },
  lotus: {
    colors: ["#17406B", "#5B4BA8"],
    glow: "#FFC4E0",
    emblem: lotus(),
  },
};

/* ---------- Which holiday is it? ---------- */

/*
  words: lower case, no spaces ("good friday" -> "goodfriday").
  On a tie, the entry listed first wins.
*/
const HOLIDAYS = [
  { label: "Christmas", art: "christmas", words: ["christmas", "xmas"] },
  { label: "Republic", art: "flag", words: ["republic", "republicday"] },
  { label: "I-Day", art: "flag", words: ["independence", "independenceday"] },
  { label: "Sankranti", art: "sankranti", words: ["sankranti", "makarsankranti", "bhogi", "kanuma"] },
  { label: "Pongal", art: "sankranti", words: ["pongal"] },
  { label: "Ugadi", art: "ugadi", words: ["ugadi", "gudipadwa"] },
  { label: "Ramzan", art: "crescent", words: ["ramzan", "ramadan", "ramjan"] },
  { label: "Bakrid", art: "crescent", words: ["bakrid", "eidaladha", "eiduladha"] },
  { label: "Muharram", art: "crescent", words: ["muharram"] },
  { label: "Milad", art: "crescent", words: ["milad", "miladunnabi", "eidmilad"] },
  { label: "Eid", art: "crescent", words: ["eid", "eidulfitr", "idulfitr"] },
  { label: "Navami", art: "ramaNavami", words: ["ramanavami", "ramnavami", "sriramanavami"] },
  { label: "Ganesh", art: "vinayaka", words: ["ganesh", "vinayaka", "vinayakachavithi", "ganeshchaturthi", "ganapati"] },
  { label: "Dussehra", art: "dussehra", words: ["dussehra", "dasara", "vijayadashami", "navaratri", "durga", "durgapuja"] },
  { label: "Diwali", art: "diwali", words: ["diwali", "deepavali"] },
  { label: "Gandhi", art: "gandhi", words: ["gandhi", "gandhijayanti", "mahatma"] },
  { label: "Shivratri", art: "shivaratri", words: ["shivaratri", "shivratri", "mahashivaratri"] },
  { label: "Krishna", art: "janmashtami", words: ["janmashtami", "krishnashtami", "krishna"] },
  { label: "Holi", art: "holi", words: ["holi", "holika"] },
  { label: "Rakhi", art: "rakhi", words: ["rakhi", "rakshabandhan", "raksha"] },
  { label: "Good Fri", art: "cross", words: ["goodfriday"] },
  { label: "Easter", art: "cross", words: ["easter"] },
  { label: "May Day", art: "labour", words: ["labour", "labourday", "mayday"] },
  { label: "Onam", art: "flower", words: ["onam"] },
  { label: "Bathukamma", art: "flower", words: ["bathukamma"] },
  { label: "Buddha", art: "lotus", words: ["buddha", "buddhapurnima"] },
  { label: "Mahavir", art: "lotus", words: ["mahavir", "mahavirjayanti"] },
  { label: "New Year", art: "newYear", words: ["newyear"] },
];

// Common words that say nothing about which holiday it is.
const IGNORED_WORDS = new Set([
  "public",
  "holiday",
  "holidays",
  "festival",
  "day",
  "happy",
  "jayanti",
  "the",
  "and",
  "eve",
  "payday",
]);

// "Chrisstmass" and "Christmas" become the same text.
const collapseRepeats = (text) => text.replace(/(.)\1+/g, "$1");

const toWords = (name) =>
  String(name ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]s?\b/g, "")
    .split(/[^a-z]+/)
    .filter(Boolean);

// Number of typing mistakes between two words; swapped letters count as one.
const countTypos = (a, b) => {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j += 1) rows[0][j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );

      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }

  return rows[a.length][b.length];
};

// Short names must be exact, otherwise "holi" would match other words.
const allowedTypos = (word) => {
  if (word.length < 5) return 0;
  if (word.length < 8) return 1;
  return word.length < 11 ? 2 : 3;
};

const findHoliday = (name) => {
  const words = toWords(name);
  const candidates = [];

  // One, two and three words together, so "Good Friday" matches "goodfriday".
  words.forEach((word, start) => {
    if (!IGNORED_WORDS.has(word)) candidates.push(word);

    for (let size = 2; size <= 3 && start + size <= words.length; size += 1) {
      const group = words.slice(start, start + size);
      if (!group.every((item) => IGNORED_WORDS.has(item))) {
        candidates.push(group.join(""));
      }
    }
  });

  let best = null;
  let bestScore = Infinity;

  HOLIDAYS.forEach((holiday) => {
    holiday.words.forEach((holidayWord) => {
      const target = collapseRepeats(holidayWord);

      candidates.forEach((candidate) => {
        const typos = countTypos(collapseRepeats(candidate), target);
        const score = typos / target.length;

        if (typos <= allowedTypos(target) && score < bestScore) {
          best = holiday;
          bestScore = score;
        }
      });
    });
  });

  return best;
};

export const getHolidayArt = (name) => {
  const holiday = findHoliday(name);
  if (!holiday) return null;

  const art = ART[holiday.art];

  return {
    label: holiday.label,
    background: `linear-gradient(165deg, ${art.colors[0]}, ${art.colors[1]})`,
    glow: art.glow,
    motion: art.motion ?? "turn",
    particles: art.particles ?? "spark",
    emblem: art.emblem,
    photo: art.photo ?? null,
  };
};
