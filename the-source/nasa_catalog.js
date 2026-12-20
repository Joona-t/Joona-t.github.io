/**
 * NASA / ESA Astronomical Catalog & Live Exoplanet Archive Snapshot
 * Source: NASA Exoplanet Archive (Caltech/IPAC TAP pscomppars), Messier/NGC/JWST/Hubble/Chandra
 * Snapshot fetched: 2026-12-21
 * Query: https://exoplanetarchive.ipac.caltech.edu/TAP/sync (top 180 nearest confirmed systems)
 */

export const NASA_META = {
  source: "NASA Exoplanet Archive (IPAC/Caltech) · Messier / NGC / JWST / Hubble / Chandra",
  fetchedAt: "2026-12-21",
  exoplanetSystems: 174,
};

/** Convert real J2000 Equatorial RA/Dec (degrees) into 3D cosmos coordinates */
export function skyToWorld(raDeg, decDeg, radius) {
  const ra = (raDeg * Math.PI) / 180;
  const dec = (decDeg * Math.PI) / 180;
  const c = Math.cos(dec);
  return [
    radius * c * Math.cos(ra),
    radius * Math.sin(dec),
    radius * c * Math.sin(ra),
  ];
}

/** Planckian blackbody color (effective temperature in Kelvin -> RGB [0..1]) */
export function kelvinToRgb(tempK) {
  const t = Math.max(2200, Math.min(28000, tempK || 5778)) / 100;
  let r, g, b;
  if (t <= 66) {
    r = 1.0;
    g = Math.max(0, Math.min(1, (99.4708025861 * Math.log(t) - 161.1195681661) / 255));
  } else {
    r = Math.max(0, Math.min(1, (329.698727446 * Math.pow(t - 60, -0.1332047592)) / 255));
    g = Math.max(0, Math.min(1, (288.1221695283 * Math.pow(t - 60, -0.0755148492)) / 255));
  }
  if (t >= 66) {
    b = 1.0;
  } else if (t <= 19) {
    b = 0.0;
  } else {
    b = Math.max(0, Math.min(1, (138.5177312231 * Math.log(t - 10) - 305.0447927307) / 255));
  }
  // Lift slightly toward crisp luminous starlight
  return [
    0.18 + r * 0.82,
    0.18 + g * 0.82,
    0.20 + b * 0.80,
  ];
}

/** Real Deep-Sky Galaxies anchored to true J2000 sky directions (log-scaled distance) */
export const NASA_GALAXIES = [
  {
    id: "milkyway",
    catalog: "Milky Way · Sgr A*",
    name: "Milky Way",
    type: "Barred Spiral",
    distance: "Home Galaxy · 0 ly",
    distMly: 0,
    ra: 266.4, dec: -29.0,
    center: [0, 0, 0],
    radius: 34,
    tilt: [0.32, 0.0, 0.14],
    arms: 4, twist: 3.1, bar: 0.22,
    swatch: "#ffd98a",
    coreColor: [1.0, 0.92, 0.72],
    armColorA: [0.42, 0.74, 1.0],
    armColorB: [1.0, 0.68, 0.42],
    count: 3400,
    desc: "Our home barred spiral (100–400B stars) orbiting Sagittarius A*, linked directly to The Source.",
  },
  {
    id: "andromeda",
    catalog: "M31 · NGC 224",
    name: "Andromeda",
    type: "Grand Spiral",
    distance: "2.54 Mly",
    distMly: 2.54,
    ra: 10.68, dec: 41.27,
    center: skyToWorld(10.68, 41.27, 94),
    radius: 32,
    tilt: [-0.46, 0.25, -0.22],
    arms: 2, twist: 3.2,
    swatch: "#b8d4ff",
    coreColor: [1.0, 0.93, 0.80],
    armColorA: [0.46, 0.72, 1.0],
    armColorB: [0.85, 0.56, 1.0],
    count: 2500,
    desc: "Our 1-trillion-star spiral neighbor approaching the Milky Way at 110 km/s to merge in ~4.5 Gyr.",
  },
  {
    id: "whirlpool",
    catalog: "M51 · NGC 5194",
    name: "Whirlpool",
    type: "Grand-Design Spiral",
    distance: "31 Mly",
    distMly: 31,
    ra: 202.47, dec: 47.20,
    center: skyToWorld(202.47, 47.20, 122),
    radius: 26,
    tilt: [0.22, -0.18, 0.14],
    arms: 2, twist: 3.6,
    swatch: "#ff9ed2",
    coreColor: [1.0, 0.90, 0.78],
    armColorA: [0.42, 0.80, 1.0],
    armColorB: [1.0, 0.44, 0.74],
    count: 2000,
    desc: "Iconic JWST grand-design spiral sculpted by tidal gravitational waves with companion NGC 5195.",
  },
  {
    id: "cartwheel",
    catalog: "ESO 350-40 · JWST",
    name: "Cartwheel",
    type: "Ring Galaxy",
    distance: "500 Mly",
    distMly: 500,
    ra: 9.43, dec: -33.71,
    center: skyToWorld(9.43, -33.71, 146),
    radius: 26,
    tilt: [0.58, -0.18, 0.30],
    ring: true,
    swatch: "#7ff2e2",
    coreColor: [1.0, 0.96, 0.84],
    armColorA: [0.22, 0.96, 0.84],
    armColorB: [0.38, 0.66, 1.0],
    count: 1900,
    desc: "Collisional emerald-teal starburst ring expanding outward from a high-speed galactic plunge.",
  },
  {
    id: "m87",
    catalog: "M87 · Virgo A (EHT)",
    name: "Virgo A (M87)",
    type: "Supergiant Elliptical + Jet",
    distance: "53.5 Mly",
    distMly: 53.5,
    ra: 187.71, dec: 12.39,
    center: skyToWorld(187.71, 12.39, 134),
    radius: 25,
    tilt: [0.15, 0.4, -0.12],
    elliptical: true,
    jet: [0.42, 0.84, 1.0],
    swatch: "#ffbe8c",
    coreColor: [1.0, 0.90, 0.72],
    armColorA: [1.0, 0.66, 0.38],
    armColorB: [0.52, 0.82, 1.0],
    count: 1700,
    desc: "First directly imaged supermassive black hole (6.5B solar masses) launching a 5,000-ly relativistic jet.",
  },
  {
    id: "cigar",
    catalog: "M82 · NGC 3034",
    name: "Cigar (M82)",
    type: "Starburst Superwind",
    distance: "12 Mly",
    distMly: 12,
    ra: 148.97, dec: 69.68,
    center: skyToWorld(148.97, 69.68, 108),
    radius: 23,
    tilt: [-0.34, -0.35, 0.42],
    arms: 5, twist: 2.2,
    jet: [1.0, 0.34, 0.62],
    swatch: "#ff72a6",
    coreColor: [1.0, 0.94, 0.98],
    armColorA: [1.0, 0.38, 0.64],
    armColorB: [0.36, 0.90, 1.0],
    count: 1700,
    desc: "Forming stars 10× faster than the Milky Way; supernova winds blast crimson hydrogen plumes into space.",
  },
  {
    id: "sombrero",
    catalog: "M104 · NGC 4594",
    name: "Sombrero",
    type: "Edge-On Lenticular",
    distance: "31 Mly",
    distMly: 31,
    ra: 190.00, dec: -11.62,
    center: skyToWorld(190.00, -11.62, 118),
    radius: 24,
    tilt: [0.10, 0.20, 0.08],
    arms: 2, twist: 1.9,
    swatch: "#ffe3a8",
    coreColor: [1.0, 0.94, 0.78],
    armColorA: [1.0, 0.76, 0.42],
    armColorB: [0.68, 0.78, 1.0],
    count: 1500,
    desc: "Radiant golden bulge encircled by a razor-crisp ring of cold interstellar dust and star clusters.",
  },
  {
    id: "centaurus_a",
    catalog: "NGC 5128 · Chandra",
    name: "Centaurus A",
    type: "Active Radio Galaxy + Jet",
    distance: "12 Mly",
    distMly: 12,
    ra: 201.37, dec: -43.02,
    center: skyToWorld(201.37, -43.02, 112),
    radius: 22,
    tilt: [-0.28, 0.14, 0.36],
    elliptical: true,
    jet: [0.76, 0.48, 1.0],
    swatch: "#cfa2ff",
    coreColor: [1.0, 0.88, 0.92],
    armColorA: [0.84, 0.56, 1.0],
    armColorB: [0.38, 0.82, 1.0],
    count: 1400,
    desc: "Merged galaxy radiating twin X-ray and radio jets powered by an active supermassive core.",
  },
  {
    id: "triangulum",
    catalog: "M33 · NGC 598",
    name: "Triangulum",
    type: "Blue Spiral",
    distance: "2.73 Mly",
    distMly: 2.73,
    ra: 23.46, dec: 30.66,
    center: skyToWorld(23.46, 30.66, 86),
    radius: 20,
    tilt: [0.42, -0.22, -0.18],
    arms: 3, twist: 2.9,
    swatch: "#7cc8ff",
    coreColor: [0.92, 0.96, 1.0],
    armColorA: [0.32, 0.78, 1.0],
    armColorB: [0.68, 0.54, 1.0],
    count: 1200,
    desc: "Third-largest Local Group galaxy teeming with young blue supergiants and H II regions.",
  },
  {
    id: "pinwheel",
    catalog: "M101 · NGC 5457",
    name: "Pinwheel",
    type: "Face-On Spiral",
    distance: "21 Mly",
    distMly: 21,
    ra: 210.80, dec: 54.35,
    center: skyToWorld(210.80, 54.35, 114),
    radius: 27,
    tilt: [0.08, 0.12, -0.10],
    arms: 5, twist: 2.7,
    swatch: "#8ce4ff",
    coreColor: [1.0, 0.94, 0.82],
    armColorA: [0.34, 0.82, 1.0],
    armColorB: [1.0, 0.56, 0.78],
    count: 1400,
    desc: "Colossal asymmetric spiral spanning 170,000 light-years, studded with 3,000+ star nurseries.",
  },
  {
    id: "lmc",
    catalog: "LMC · Tarantula",
    name: "Magellanic Cloud",
    type: "Irregular Satellite",
    distance: "163 kly",
    distMly: 0.163,
    ra: 80.89, dec: -69.76,
    center: skyToWorld(80.89, -69.76, 68),
    radius: 17,
    tilt: [-0.20, 0.30, 0.25],
    arms: 2, twist: 1.4, bar: 0.45,
    swatch: "#9af7d8",
    coreColor: [0.95, 0.98, 1.0],
    armColorA: [0.36, 0.94, 0.82],
    armColorB: [0.98, 0.46, 0.72],
    count: 900,
    desc: "Satellite dwarf galaxy hosting the Tarantula Nebula — the brightest starburst region in the Local Group.",
  },
  {
    id: "stephans",
    catalog: "NGC 7318 · JWST",
    name: "Stephan's Quintet",
    type: "Compact Interacting Group",
    distance: "290 Mly",
    distMly: 290,
    ra: 339.00, dec: 33.97,
    center: skyToWorld(339.00, 33.97, 154),
    radius: 25,
    tilt: [0.36, 0.42, -0.26],
    arms: 4, twist: 2.5,
    swatch: "#ffb36b",
    coreColor: [1.0, 0.90, 0.76],
    armColorA: [1.0, 0.62, 0.34],
    armColorB: [0.46, 0.86, 1.0],
    count: 1300,
    desc: "Five galaxies locked in a cosmic dance, sending colossal shockwaves through intergalactic gas.",
  },
];

/** Iconic Hubble / JWST / Chandra Nebulae & Supernova Remnants */
export const NASA_NEBULAE = [
  {
    id: "crab",
    catalog: "M1 · SN 1054",
    name: "Crab Nebula",
    type: "Supernova Remnant",
    distance: "6,500 ly",
    pos: skyToWorld(83.63, 22.01, 52),
    radius: 13,
    colorA: [0.22, 0.92, 1.0],
    colorB: [1.0, 0.48, 0.34],
    desc: "Expanding remnant of a supernova seen on Earth in 1054 AD, energized by a 30-Hz pulsar.",
  },
  {
    id: "pillars",
    catalog: "M16 · Eagle Nebula (JWST)",
    name: "Pillars of Creation",
    type: "Star-Forming Nebula",
    distance: "6,500 ly",
    pos: skyToWorld(274.70, -13.80, 58),
    radius: 14,
    colorA: [1.0, 0.72, 0.36],
    colorB: [0.26, 0.82, 0.86],
    desc: "Towering light-year-tall spires of cool hydrogen sculpted by fierce newborn O-type stars.",
  },
  {
    id: "carina",
    catalog: "NGC 3372 · Cosmic Cliffs",
    name: "Carina Nebula",
    type: "Giant H II Region",
    distance: "8,500 ly",
    pos: skyToWorld(161.26, -59.87, 64),
    radius: 16,
    colorA: [1.0, 0.56, 0.32],
    colorB: [0.34, 0.68, 1.0],
    desc: "Vast luminous cavity where massive stars carve glowing amber cliffs out of cosmic dust.",
  },
  {
    id: "orion",
    catalog: "M42 · NGC 1976",
    name: "Orion Nebula",
    type: "Diffuse Stellar Nursery",
    distance: "1,344 ly",
    pos: skyToWorld(83.82, -5.39, 44),
    radius: 12,
    colorA: [1.0, 0.44, 0.76],
    colorB: [0.46, 0.72, 1.0],
    desc: "Closest region of massive star formation to Earth, lit from within by the Trapezium cluster.",
  },
  {
    id: "helix",
    catalog: "NGC 7293 · Eye of God",
    name: "Helix Nebula",
    type: "Planetary Nebula",
    distance: "655 ly",
    pos: skyToWorld(337.41, -20.84, 48),
    radius: 11,
    colorA: [0.26, 0.90, 0.98],
    colorB: [1.0, 0.52, 0.38],
    desc: "Glowing shell shed by a dying Sun-like star — a preview of our own Solar System's distant future.",
  },
];

/** 22 Brightest Real Stars — [name, RAdeg, DECdeg, distLy, TeffK] */
export const NASA_BRIGHT_STARS = [
  ["Sirius", 101.287, -16.716, 8.6, 9940],
  ["Canopus", 95.988, -52.696, 310, 7400],
  ["Rigil Kentaurus", 219.902, -60.834, 4.37, 5790],
  ["Arcturus", 213.915, 19.182, 36.7, 4286],
  ["Vega", 279.235, 38.784, 25.0, 9602],
  ["Capella", 79.172, 45.998, 42.9, 4970],
  ["Rigel", 78.634, -8.202, 860, 12100],
  ["Procyon", 114.825, 5.225, 11.46, 6530],
  ["Betelgeuse", 88.793, 7.407, 548, 3600],
  ["Achernar", 24.429, -57.237, 139, 15000],
  ["Hadar", 210.956, -60.373, 390, 25000],
  ["Altair", 297.696, 8.868, 16.7, 7550],
  ["Aldebaran", 68.980, 16.509, 65.3, 3910],
  ["Antares", 247.352, -26.432, 550, 3660],
  ["Spica", 201.298, -11.161, 250, 25300],
  ["Pollux", 116.329, 28.026, 33.8, 4666],
  ["Fomalhaut", 344.413, -29.622, 25.1, 8590],
  ["Deneb", 310.358, 45.280, 2615, 8525],
  ["Regulus", 152.093, 11.967, 79.3, 12460],
  ["Castor", 113.649, 31.888, 51, 10286],
  ["Bellatrix", 81.283, 6.350, 250, 22000],
  ["Polaris", 37.955, 89.264, 433, 6015],
];

/** Real Cosmological Timeline (NASA / Planck Collaboration) */
export const NASA_COSMIC_ERAS = [
  { id: "planck", label: "Planck Epoch", age: "t < 10⁻⁴³ s", exp: 0.05, desc: "All forces and matter unified in one incandescent singularity — The Source." },
  { id: "inflation", label: "Cosmic Inflation", age: "10⁻³⁶ – 10⁻³² s", exp: 0.18, desc: "Spacetime stretches exponentially, seeding quantum ripples that become galaxies." },
  { id: "cmb", label: "Recombination (CMB)", age: "380,000 yr", exp: 0.36, desc: "The universe cools enough for the first atoms and the golden Cosmic Microwave Background." },
  { id: "dawn", label: "Cosmic Dawn", age: "200 Myr", exp: 0.56, desc: "First-generation Population III stars ignite inside dark-matter filaments (JWST frontier)." },
  { id: "assembly", label: "Galaxy Assembly", age: "1–3 Gyr", exp: 0.78, desc: "Merging protogalaxies sculpt spirals, supermassive black holes, and blazing quasars." },
  { id: "supernovae", label: "Elemental Enrichment", age: "4–8 Gyr", exp: 0.90, desc: "Supernovae forge carbon, oxygen, gold, and iron — seeding future rocky worlds." },
  { id: "now", label: "Living Cosmic Web", age: "13.8 Gyr", exp: 1.0, desc: "12 cataloged galaxies, 5 nebulae & 174 NASA exoplanet systems woven as one." },
];

/**
 * Live-fetched NASA Exoplanet Archive systems (unique nearest hosts)
 * Tuple: [pl_name, hostname, sy_dist_pc, st_teff_K, ra_deg, dec_deg, pl_rade, pl_eqt_K, disc_year, facility]
 */
export const NASA_EXOPLANETS = [["Barnard b","Barnard's star",1.83,3195,269.449,4.738,0.72,438,2024,"Paranal Observatory"],["GJ 1061 d","GJ 1061",3.67,2953,54.003,-44.514,1.16,242,2020,"La Silla Observatory"],["GJ 1002 b","GJ 1002",4.85,3024,1.676,-7.546,1.03,231,2022,"Multiple Observatories"],["HD 219134 c","HD 219134",6.53,4798,348.337,57.17,1.47,716,2015,"Roque de los Muchachos Observatory"],["L 363-38 b","L 363-38",10.23,3129,10.856,-41.295,2.0,330,2023,"Paranal Observatory"],["HD 3651 b","HD 3651",11.13,5221,9.839,21.249,10.1,433,2003,"Multiple Observatories"],["HD 140901 b","HD 140901",15.25,5610,236.869,-37.917,4.07,904,2022,"Multiple Observatories"],["51 Peg b","51 Peg",15.46,5761,344.368,20.769,14.1,1329,1995,"Haute-Provence Observatory"],["GJ 676 A c","GJ 676 A",16.03,3734,262.545,-51.638,12.3,48,2016,"Paranal Observatory"],["GJ 3082 b","GJ 3082",16.62,3910,18.643,-53.941,2.79,458,2020,"Multiple Facilities"],["GJ 508.2 b","GJ 508.2",16.64,3720,200.244,34.278,null,59,2025,"Calar Alto Observatory"],["TOI-4324 b","TOI-4324",17.04,3479,145.646,-19.236,1.23,439,2026,"TESS"],["HIP 54373 c","HIP 54373",18.72,4021,166.864,-19.292,3.57,463,2019,"Las Campanas Observatory"],["BD-06 1339 c","BD-06 1339",20.27,4324,88.251,-5.996,8.38,262,2013,"La Silla Observatory"],["GJ 328 c","GJ 328",20.53,3897,133.782,1.542,4.91,184,2023,"Roque de los Muchachos Observatory"],["TOI-6662 b","TOI-6662",21.18,3359,84.856,74.767,0.94,1114,2026,"TESS"],["HD 45184 b","HD 45184",21.95,5869,96.182,-28.781,3.52,1156,2019,"La Silla Observatory"],["HD 164922 d","HD 164922",22.0,5390,270.63,26.31,1.83,788,2020,"Roque de los Muchachos Observatory"],["HD 39855 b","HD 39855",23.26,5576,88.626,-19.704,2.85,1146,2019,"Las Campanas Observatory"],["HD 199509 b","HD 199509",24.31,5796,317.345,-82.027,7.43,411,2022,"Multiple Observatories"],["HD 142 b","HD 142",26.19,6245,1.584,-49.075,12.7,358,2001,"Anglo-Australian Telescope"],["HD 39194 b","HD 39194",26.41,5205,86.129,-70.138,1.99,915,2021,"La Silla Observatory"],["HD 181433 c","HD 181433",26.88,4918,291.287,-66.468,null,154,2008,"La Silla Observatory"],["TOI-2018 b","TOI-2018",28.0,4174,229.837,29.208,2.27,576,2023,"TESS"],["TOI-4438 b","TOI-4438",30.03,3501,270.317,35.595,2.4,446,2024,"TESS"],["HD 8326 b","HD 8326",30.69,4914,20.531,-26.894,9.58,287,2019,"Las Campanas Observatory"],["K2-239 d","K2-239",31.08,3420,160.594,4.441,1.1,399,2018,"K2"],["TOI-4559 b","TOI-4559",31.64,3558,211.014,-30.014,1.42,554,2024,"TESS"],["HD 197037 b","HD 197037",33.19,6150,309.887,42.248,13.9,217,2012,"McDonald Observatory"],["HD 51608 b","HD 51608",35.06,5358,103.714,-55.26,3.62,760,2019,"La Silla Observatory"],["LHS 1903 c","LHS 1903",35.69,3664,107.866,48.328,2.05,559,2026,"TESS"],["TOI-5720 b","TOI-5720",35.83,3325,170.314,25.273,1.09,708,2024,"TESS"],["HD 63454 b","HD 63454",37.69,4812,114.841,-78.279,12.31,1018,2005,"La Silla Observatory"],["HD 117618 b","HD 117618",37.78,5990,203.107,-47.272,8.59,746,2004,"Anglo-Australian Telescope"],["HD 7449 b","HD 7449",38.66,6024,18.621,-5.048,12.6,183,2011,"La Silla Observatory"],["HIP 19976 b","HIP 19976",40.27,4316,64.26,-40.799,4.94,378,2022,"Multiple Observatories"],["BD-08 2823 b","BD-08 2823",41.33,4816,150.197,-9.517,null,799,2009,"La Silla Observatory"],["HD 27894 d","HD 27894",43.82,4875,65.198,-59.41,12.7,96,2017,"La Silla Observatory"],["K2-3 c","K2-3",44.07,3844,172.335,-1.455,1.58,372,2015,"K2"],["HD 25463 b","HD 25463",45.62,6353,60.748,9.208,2.55,1198,2023,"TESS"],["HD 26736 b","HD 26736",45.75,5830,63.635,23.575,13.0,null,2026,"European Space Agency (ESA) Gaia Satellite"],["HD 34445 d","HD 34445",46.09,5836,79.421,7.353,6.07,476,2017,"Multiple Observatories"],["HD 25912 b","HD 25912",49.17,5921,60.907,-51.932,6.9,579,2022,"Multiple Observatories"],["HD 222155 b","HD 222155",50.61,5701,354.503,48.996,13.4,165,2011,"Haute-Provence Observatory"],["HD 200297 b","HD 200297",51.09,5756,315.772,-19.321,13.6,null,2026,"European Space Agency (ESA) Gaia Satellite"],["BD+45 564 b","BD+45 564",53.62,5004,32.947,45.924,13.6,239,2021,"Haute-Provence Observatory"],["HD 212301 b","HD 212301",54.23,6239,336.88,-77.718,14.2,1871,2005,"La Silla Observatory"],["HD 93351 c","HD 93351",56.16,5408,161.678,-1.689,12.3,75,2022,"Multiple Observatories"],["HD 217958 b","HD 217958",61.8,5931,346.137,-25.692,14.2,170,2022,"Multiple Observatories"],["DMPP-1 d","DMPP-1",62.54,6196,86.776,-10.63,2.02,1632,2019,"La Silla Observatory"],["HD 108236 e","HD 108236",64.6,5660,186.574,-51.363,3.08,636,2020,"TESS"],["TOI-1648 b","TOI-1648",69.83,4850,45.401,69.23,2.54,799,2025,"TESS"],["TOI-1238 b","TOI-1238",70.71,4089,201.382,68.836,1.21,1133,2022,"TESS"],["TOI-1742 b","TOI-1742",72.89,5815,257.329,71.877,2.37,694,2024,"TESS"],["TOI-1260 c","TOI-1260",73.6,4227,157.144,65.854,2.76,651,2021,"TESS"],["HD 67087 b","HD 67087",76.52,6330,121.916,31.551,13.1,366,2015,"Multiple Observatories"],["TOI-969 c","TOI-969",77.26,4435,115.137,2.099,12.4,96,2022,"Multiple Observatories"],["TOI-1105 b","TOI-1105",79.52,4678,146.054,-89.472,3.06,756,2026,"TESS"],["TOI-5817 b","TOI-5817",80.75,5770,322.378,21.475,3.08,950,2025,"TESS"],["TOI-5803 b","TOI-5803",84.01,5134,327.249,6.278,3.27,679,2023,"TESS"],["Kepler-408 b","Kepler-408",88.78,6104,284.786,48.423,0.82,1561,2014,"Kepler"],["TOI-697 b","TOI-697",93.77,5682,69.704,-36.681,2.36,840,2026,"TESS"],["HD 120056 b","HD 120056",95.57,5764,207.131,-55.615,12.5,null,2026,"European Space Agency (ESA) Gaia Satellite"],["Kepler-446 b","Kepler-446",96.34,3359,282.25,44.921,1.5,648,2015,"Kepler"],["TOI-762 A b","TOI-762 A",98.45,3266,166.075,-47.821,8.34,555,2024,"TESS"],["Kepler-504 b","Kepler-504",99.07,3519,284.922,45.972,1.59,374,2016,"Kepler"],["HD 77946 b","HD 77946",99.45,6007,136.778,46.672,2.9,1129,2024,"TESS"],["TOI-251 b","TOI-251",99.52,5875,353.062,-37.256,2.74,1041,2021,"TESS"],["TOI-1244 b","TOI-1244",102.55,4599,256.28,69.519,2.47,715,2024,"TESS"],["TOI-7550 b","TOI-7550",103.36,3775,83.049,-44.675,2.9,938,2026,"TESS"],["TOI-1268 b","TOI-1268",109.56,5300,198.389,62.305,9.1,919,2022,"TESS"],["HD 99283 b","HD 99283",111.09,4886,171.487,55.851,13.8,759,2021,"Okayama Astrophysical Observatory"],["TOI-201 d","TOI-201",113.83,6423,87.402,-54.91,1.39,1338,2026,"TESS"],["K2-216 b","K2-216",115.46,4503,11.48,6.347,1.75,1103,2018,"K2"],["TOI-1839 b","TOI-1839",116.09,5347,196.833,5.852,2.27,1585,2026,"TESS"],["TIC 260969020 b","TIC 260969020",121.22,4573,74.941,-79.586,2.23,null,2026,"TESS"],["HD 33142 b","HD 33142",121.38,5025,76.898,-13.986,13.7,478,2011,"W. M. Keck Observatory"],["TOI-5968 b","TOI-5968",122.83,5940,349.268,31.354,2.69,956,2026,"TESS"],["Kepler-78 b","Kepler-78",124.38,5058,293.742,44.448,1.2,2223,2013,"Kepler"],["TOI-2295 b","TOI-2295",126.28,5730,281.576,50.492,16.48,747,2024,"TESS"],["HD 102888 b","HD 102888",126.48,4990,177.655,-27.278,12.8,689,2025,"La Silla Observatory"],["K2-228 b","K2-228",129.46,4715,187.295,-6.834,1.21,914,2018,"K2"],["TOI-5108 b","TOI-5108",130.92,5808,166.27,11.246,6.6,1180,2025,"TESS"],["TOI-4495 b","TOI-4495",132.21,6210,286.362,37.026,2.48,1735,2026,"TESS"],["TIC 153919886 b","TIC 153919886",132.33,4137,171.844,68.181,2.71,null,2026,"TESS"],["K2-90 c","K2-90",134.19,4422,59.153,22.472,1.3,908,2016,"K2"],["K2-165 d","K2-165",134.59,5185,184.9,0.968,2.65,629,2018,"K2"],["HD 10442 b","HD 10442",135.37,4912,25.472,2.704,13.6,234,2014,"W. M. Keck Observatory"],["WASP-38 b","WASP-38",136.24,6180,243.96,10.032,13.79,1250,2010,"SuperWASP"],["HD 143811 AB b","HD 143811 A",136.61,6791,240.889,-30.137,15.69,1042,2025,"Paranal Observatory"],["TOI-5595 b","TOI-5595",136.96,4417,110.46,35.222,4.74,621,2026,"TESS"],["HD 95089 c","HD 95089",136.96,4918,164.699,1.729,13.1,293,2016,"W. M. Keck Observatory"],["HD 100655 b","HD 100655",137.18,4891,173.765,20.442,13.5,907,2011,"Bohyunsan Optical Astronomical Observatory"],["HD 89703 b","HD 89703",137.7,4687,154.7,-66.954,12.2,null,2026,"European Space Agency (ESA) Gaia Satellite"],["DMPP-2 d","DMPP-2",137.94,6500,27.408,-34.459,11.6,1105,2026,"Multiple Observatories"],["TOI-1249 b","TOI-1249",139.49,5497,200.562,66.309,3.27,727,2024,"TESS"],["HD 96063 b","HD 96063",140.06,5020,166.185,-2.513,13.7,501,2011,"W. M. Keck Observatory"],["USco1556 b","USco1556 A",140.63,3410,239.104,-25.689,12.3,2240,2019,"Multiple Observatories"],["TOI-669 b","TOI-669",142.87,5597,158.901,-5.181,2.59,1125,2023,"TESS"],["K2-251 b","K2-251",147.03,3717,190.689,-8.536,2.35,437,2018,"K2"],["HD 13167 b","HD 13167",148.93,5671,32.058,-24.696,13.1,209,2018,"W. M. Keck Observatory"],["WASP-74 b","WASP-74",149.22,5990,304.539,-1.076,15.24,1865,2015,"SuperWASP"],["TOI-5160 b","TOI-5160",151.47,5622,114.639,31.394,2.4,1016,2026,"TESS"],["TIC 65612701 b","TIC 65612701",151.62,5692,310.474,36.339,5.08,null,2026,"TESS"],["TOI-1478 b","TOI-1478",152.89,5597,126.434,-13.56,11.99,918,2021,"TESS"],["HD 125390 b","HD 125390",153.65,4882,214.539,38.967,11.9,320,2019,"W. M. Keck Observatory"],["HD 11343 c","HIP 8541",155.12,4672,27.527,-54.465,13.9,613,2022,"Multiple Observatories"],["K2-32 e","K2-32",157.68,5271,252.426,-19.543,1.21,1066,2019,"K2"],["K2-123 b","K2-123",161.56,4035,134.444,21.453,2.76,338,2017,"K2"],["K2-408 b","K2-408",162.31,5335,227.917,-17.684,1.68,null,2022,"K2"],["Kepler-398 c","Kepler-398",177.35,4493,291.469,40.344,1.01,536,2014,"Kepler"],["TIC 24750448 c","TIC 24750448",178.15,4545,26.196,-68.645,3.09,null,2026,"TESS"],["TOI-1281 b","TOI-1281",178.26,6191,199.443,71.721,2.68,1227,2026,"TESS"],["K2-37 c","K2-37",179.94,5352,243.451,-24.787,2.41,839,2016,"K2"],["Pr0201 b","Pr0201",180.64,6174,130.432,20.227,14.2,1303,2012,"Fred Lawrence Whipple Observatory"],["TOI-6158 b","TOI-6158",180.96,3467,333.894,16.285,10.4,636,2026,"TESS"],["TOI-5143 c","TOI-5143",181.38,5183,165.365,5.139,16.25,904,2025,"TESS"],["TOI-4578 b","TOI-4578",182.25,5951,184.211,75.14,2.27,842,2026,"TESS"],["HD 131724 b","HD 131724",185.8,4766,223.575,32.017,12.1,null,2026,"European Space Agency (ESA) Gaia Satellite"],["WASP-104 b","WASP-104",185.93,5475,160.602,7.435,12.74,1516,2014,"SuperWASP"],["HD 202696 b","HD 202696",188.55,5040,319.225,27.258,null,492,2019,"W. M. Keck Observatory"],["TOI-6954 b","TOI-6954",190.04,5171,168.324,-2.788,3.64,930,2026,"TESS"],["K2-38 b","K2-38",192.69,5731,240.033,-23.189,1.54,1266,2016,"K2"],["TOI-2158 c","TOI-2158",198.47,5673,276.81,20.527,13.5,null,2026,"Multiple Facilities"],["K2-261 b","K2-261",213.28,5490,163.032,0.493,9.27,1036,2018,"K2"],["HD 102329 c","HD 102329",217.11,4830,176.694,3.474,13.5,null,2016,"W. M. Keck Observatory"],["K2-254 b","K2-254",227.78,4629,185.551,-4.717,1.63,791,2018,"K2"],["XO-6 b","XO-6",235.48,6720,94.793,73.828,23.2,1577,2016,"XO"],["KELT-6 c","KELT-6",240.73,6272,195.982,30.64,13.0,242,2015,"Multiple Observatories"],["Kepler-1994 b","Kepler-1994",241.99,5495,297.149,46.297,0.51,1032,2023,"Kepler"],["TOI-7510 b","TOI-7510",249.01,5720,273.728,-54.434,7.31,878,2025,"TESS"],["Kepler-1074 b","Kepler-1074",250.82,4002,284.477,46.253,1.25,568,2016,"Kepler"],["TIC 4672985 b","TIC 4672985",253.38,5757,38.471,-10.657,11.5,517,2024,"TESS"],["TOI-1226 b","TOI-1226",257.93,5435,103.755,-69.867,2.41,1123,2026,"TESS"],["HD 81817 b","HD 81817",269.13,4140,144.272,81.326,12.0,1016,2020,"Bohyunsan Optical Astronomical Observatory"],["K2-289 b","K2-289",274.3,5529,246.643,-15.793,9.1,753,2019,"K2"],["K2-396 b","K2-396",274.86,5236,74.693,17.269,1.58,null,2022,"K2"],["K2-224 c","K2-224",275.25,5620,189.704,-10.061,2.41,764,2018,"K2"],["HAT-P-57 b","HAT-P-57",279.86,6330,274.743,10.597,19.5,2200,2015,"HATNet"],["K2-270 b","K2-270",280.52,4877,131.267,13.55,1.38,1203,2018,"K2"],["TOI-2147 b","TOI-2147",282.11,5983,155.642,83.084,10.5,820,2026,"TESS"],["HATS-1 b","HATS-1",283.97,5870,175.525,-23.355,14.59,1359,2012,"HATSouth"],["TIC 320419023 b","TIC 320419023",288.89,5703,118.073,11.824,2.77,null,2026,"TESS"],["HAT-P-46 b","HAT-P-46",290.74,6120,270.444,-2.971,14.39,1458,2014,"HATNet"],["Kepler-1713 b","Kepler-1713",295.29,6477,287.346,43.378,1.72,900,2021,"Kepler"],["Kepler-1912 b","Kepler-1912",297.02,5734,282.118,46.224,1.36,976,2021,"Kepler"],["TOI-4914 b","TOI-4914",299.89,5805,204.543,-28.143,12.87,894,2024,"TESS"],["Kepler-533 b","Kepler-533",302.95,4758,293.686,48.825,3.38,423,2016,"Kepler"],["TOI-4747 b","TOI-4747",304.62,5595,86.428,-45.029,3.96,1035,2026,"TESS"],["Kepler-1680 b","Kepler-1680",310.31,5021,297.075,39.934,1.36,771,2020,"Kepler"],["EPIC 249893012 d","EPIC 249893012",321.3,5430,228.248,-16.725,3.94,752,2020,"K2"],["Kepler-1558 b","Kepler-1558",325.74,5101,286.819,46.912,0.68,1019,2016,"Kepler"],["TOI-2421 b","TOI-2421",327.93,5607,33.154,-35.391,10.37,1534,2022,"TESS"],["Kepler-197 c","Kepler-197",330.57,6004,295.226,50.559,1.23,930,2014,"Kepler"],["K2-186 b","K2-186",330.74,5784,135.335,18.825,3.17,null,2018,"K2"],["K2-187 e","K2-187",330.92,5438,132.524,23.192,1.9,698,2018,"K2"],["TOI-5335 b","TOI-5335",331.29,5529,46.952,15.359,4.02,1048,2026,"TESS"],["TOI-1294 b","TOI-1294",332.65,5718,223.093,70.477,10.12,1393,2024,"TESS"],["Kepler-1629 b","Kepler-1629",336.09,5776,280.207,43.774,0.77,1081,2016,"Kepler"],["CoRoT-10 b","CoRoT-10",338.39,5075,291.064,0.746,10.87,600,2010,"CoRoT"],["Kepler-1063 b","Kepler-1063",343.23,5945,290.527,38.143,1.49,931,2016,"Kepler"],["Kepler-98 b","Kepler-98",350.31,5539,285.662,37.965,1.99,1592,2014,"Kepler"],["Kepler-1800 b","Kepler-1800",350.45,5343,297.651,40.352,1.0,1533,2021,"Kepler"],["HAT-P-52 b","HAT-P-52",361.15,5131,42.722,29.022,11.31,1218,2015,"HATNet"],["Kepler-1087 b","Kepler-1087",362.62,5589,294.979,46.006,0.61,2161,2016,"Kepler"],["WASP-64 b","WASP-64",369.93,5400,101.115,-32.858,14.25,1689,2012,"SuperWASP"],["Kepler-1718 b","Kepler-1718",375.52,5731,292.235,42.909,2.57,345,2021,"Kepler"],["Kepler-547 b","Kepler-547",378.97,4828,286.119,44.345,4.0,768,2016,"Kepler"],["Kepler-316 c","Kepler-316",384.94,4204,290.826,44.184,1.16,577,2014,"Kepler"],["TOI-1295 b","TOI-1295",388.23,6280,256.672,67.872,15.69,2360,2024,"TESS"],["TIC 290487717 b","TIC 290487717",395.57,5329,139.087,2.551,6.64,null,2026,"TESS"],["TOI-375 b","TOI-375",396.21,5260,47.15,-77.383,10.77,1373,2026,"TESS"],["Kepler-128 b","Kepler-128",396.38,6072,282.492,43.98,1.42,968,2013,"Kepler"],["Kepler-1542 b","Kepler-1542",399.11,5564,285.728,42.654,0.76,1160,2016,"Kepler"]];
