import { altText } from "../../core/format.js";

// A callsign's first three letters are the airline's ICAO code when a digit follows.
export const AIRLINES = {
  TGZ: "Georgian Airways", MYW: "MyWay Airlines", AHY: "Azerbaijan Airlines", AZG: "Silk Way West",
  THY: "Turkish Airlines", PGT: "Pegasus", TKJ: "AJet", SXS: "SunExpress",
  QTR: "Qatar Airways", UAE: "Emirates", FDB: "flydubai", ETD: "Etihad", ABY: "Air Arabia",
  AFL: "Aeroflot", SBI: "S7 Airlines", SDM: "Rossiya", UTA: "UTair", AUL: "Smartavia",
  WZZ: "Wizz Air", WMT: "Wizz Air Malta", WUK: "Wizz Air UK", LOT: "LOT Polish Airlines",
  AUA: "Austrian", DLH: "Lufthansa", AFR: "Air France", KLM: "KLM", BAW: "British Airways",
  BTI: "airBaltic", ISR: "Israir", ELY: "El Al", IRA: "Iran Air", IRM: "Mahan Air",
  KAC: "Kuwait Airways", GFA: "Gulf Air", SVA: "Saudia", KZR: "Air Astana", UZB: "Uzbekistan Airways",
  CCA: "Air China", CES: "China Eastern", CSN: "China Southern", AIC: "Air India", CAL: "China Airlines",
  CHH: "Hainan Airlines", XAX: "AirAsia X", UPS: "UPS", FDX: "FedEx", CPA: "Cathay Pacific", BLX: "TUI fly Nordic",
  RYR: "Ryanair", EZY: "easyJet", EJU: "easyJet Europe", VLG: "Vueling", IBE: "Iberia", SWR: "Swiss", SAS: "SAS",
  FIN: "Finnair", TAP: "TAP Air Portugal", AEE: "Aegean", EIN: "Aer Lingus", VIR: "Virgin Atlantic", ITY: "ITA Airways",
  EWG: "Eurowings", CFG: "Condor", BEL: "Brussels Airlines", NOZ: "Norwegian", NSZ: "Norwegian", EXS: "Jet2", TOM: "TUI",
  AAL: "American Airlines", DAL: "Delta", UAL: "United", SWA: "Southwest", JBU: "JetBlue", ASA: "Alaska Airlines",
  ACA: "Air Canada", WJA: "WestJet", AMX: "Aeroméxico", AZU: "Azul", TAM: "LATAM Brasil", ETH: "Ethiopian Airlines",
  MSR: "EgyptAir", RAM: "Royal Air Maroc", SIA: "Singapore Airlines", QFA: "Qantas", ANA: "ANA", JAL: "Japan Airlines",
  KAL: "Korean Air", AEA: "Air Europa", AAR: "Asiana", EVA: "EVA Air", IGO: "IndiGo", CLX: "Cargolux", GTI: "Atlas Air", DHK: "DHL", BCS: "DHL",
};
export const QUICK_PICKS = ["AAL", "DAL", "UAL", "SWA", "RYR", "UAE"];
// adsb.lol only sends the ICAO type code; adsb.fi sends a description.
export const TYPES = {
  A319: "Airbus A319", A320: "Airbus A320", A20N: "Airbus A320neo", A321: "Airbus A321", A21N: "Airbus A321neo",
  A332: "Airbus A330-200", A333: "Airbus A330-300", A339: "Airbus A330-900", A359: "Airbus A350-900", A35K: "Airbus A350-1000",
  A388: "Airbus A380", B737: "Boeing 737-700", B738: "Boeing 737-800", B739: "Boeing 737-900", B38M: "Boeing 737 MAX 8",
  B39M: "Boeing 737 MAX 9", B744: "Boeing 747-400", B748: "Boeing 747-8", B752: "Boeing 757-200", B763: "Boeing 767-300",
  B772: "Boeing 777-200", B77L: "Boeing 777-200LR", B77W: "Boeing 777-300ER", B788: "Boeing 787-8", B789: "Boeing 787-9",
  B78X: "Boeing 787-10", E190: "Embraer 190", E195: "Embraer 195", CRJ9: "Bombardier CRJ900", AT72: "ATR 72",
  AT76: "ATR 72-600", DH8D: "Dash 8-400", SU95: "Sukhoi Superjet 100", C17: "Boeing C-17", A400: "Airbus A400M",
};

export const airlineCode = (a) => /^([A-Z]{3})\d/.exec(a.callsign ?? "")?.[1] ?? null;
export const airlineName = (a) => AIRLINES[airlineCode(a)] ?? null;
export function typeName(a) {
  const t = a.aircraft_type;
  if (!t) return null;
  if (TYPES[t]) return TYPES[t];
  if (/\s/.test(t) || t.length > 5) {
    // "BOEING 777-300ER" -> "Boeing 777-300ER"; words with digits stay as they are
    return t.split(" ").map((w) => /\d/.test(w) || w.length <= 3 ? w : w[0] + w.slice(1).toLowerCase()).join(" ");
  }
  return t;
}
// some light aircraft broadcast junk like "2" as a callsign
export const realCallsign = (a) => (a.callsign && a.callsign.length >= 3 && /[A-Z]/i.test(a.callsign) ? a.callsign : null);
export const titleOf = (a) => realCallsign(a) || a.registration || a.icao24.toUpperCase();
// ADS-B altitude is pressure altitude (vs 1013.25 hPa), so on high-pressure
// days planes near sea level can read below zero. Below ~50 m the rounded
// figure would show "0 ft" / "0.0 km", which says nothing either.
export const belowZero = (a) => a.baro_altitude_m != null && a.baro_altitude_m < 50;
export const fmtAlt = (a) => a.on_ground ? "On ground"
  : a.baro_altitude_m == null ? "–"
  : belowZero(a) ? "Near ground level"
  : altText(a.baro_altitude_m);
export const DIRS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
export const dirOf = (a) => a.heading_deg == null ? null : DIRS[Math.round(Number(a.heading_deg) / 45) % 8];

export function summary(a) {
  if (a.on_ground) {
    const moving = a.velocity_ms != null && a.velocity_ms > 3;
    return moving ? "On the ground, taxiing." : "On the ground.";
  }
  const v = a.vertical_rate_ms;
  const level = v == null || Math.abs(v) < 1.5;
  const verb = level ? (belowZero(a) ? "Moving" : "Cruising") : v > 0 ? "Climbing" : "Descending";
  const dir = dirOf(a);
  const alt = a.baro_altitude_m == null ? ""
    : belowZero(a) ? "near ground level"
    : `${verb === "Cruising" ? "at" : "through"} ${altText(a.baro_altitude_m)}`;
  const speed = a.velocity_ms != null ? `${Math.round(a.velocity_ms * 3.6).toLocaleString()} km/h` : "";
  return `${verb}${dir ? ` ${dir}` : ""} ${alt}${alt && speed ? ", " : ""}${speed}.`.replace(/\s+/g, " ").replace(" .", ".");
}
