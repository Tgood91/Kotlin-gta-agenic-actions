// What makes each drivable city its own: where it is, how streets and buildings read, and where vendors go.
// Points are [latitude, longitude]; `spots` are metres from the origin.
export const CITIES = {
  calgary: {
    out: "downtown.json",
    origin: [-114.0631, 51.0443], // the Calgary Tower
    corners: [[51.0566, -114.0955], [51.0362, -114.04]],
    start: [0, 60],
    kinds: ["glass", "brick", "house", "tower", "dome"],
    kindOf: (t) => (t.name === "Calgary Tower" ? 3 : /Saddledome/.test(t.name ?? "") ? 4 : -1),
    // Transit and walking streets that are fun to drive: 7 Avenue, Stephen Avenue and the Peace Bridge.
    walk: (t) =>
      (/^7 Avenue|^8 Avenue/.test(t.name ?? "") && ["service", "pedestrian", "busway"].includes(t.highway)) ||
      (/Peace Bridge/.test(`${t.name ?? ""} ${t["bridge:name"] ?? ""}`) && ["footway", "cycleway", "path"].includes(t.highway)),
    service: (t) => t.service === "alley",
    heights: { house: 7, apartments: 15, big: 12, other: 8 },
    vendors: [
      ["garage", 51.0428, -114.0655], ["cab", 51.0454, -114.0605], ["cab", 51.0386, -114.0735],
      ["food", 51.0459, -114.0705], ["food", 51.0383, -114.0800], ["food", 51.0480, -114.0545], ["food", 51.0405, -114.0660], ["food", 51.0500, -114.0725],
      ["market", 51.0419, -114.0755], ["market", 51.0459, -114.0475], ["market", 51.0478, -114.0900],
      ["mill", 51.0407, -114.0470], ["ops", 51.0465, -114.0625], ["race", 51.0375, -114.0640], ["parcel", 51.0440, -114.0850], ["tow", 51.0425, -114.0560],
    ],
    circuit: [[51.0478, -114.0800], [51.0478, -114.0600], [51.0420, -114.0590], [51.0378, -114.0640], [51.0378, -114.0800], [51.0430, -114.0830]],
    spots: [[-350, -250], [300, -250], [-700, 150], [250, 250], [-300, 450], [-800, 550], [-650, -300], [50, 600], [-120, 120], [420, 40]],
  },
  chicago: {
    out: "chicago.json",
    origin: [-87.6278, 41.882], // State and Madison, where Chicago's street numbers start
    corners: [[41.8945, -87.642], [41.8745, -87.5985]],
    start: [0, 0],
    kinds: ["glass", "brick", "house", "willis"],
    kindOf: (t) => (t.name === "Willis Tower" ? 3 : -1),
    skip: (t) => t.name === "Centennial Wheel", // has its own model
    walk: () => false,
    service: (t) => t.service === "alley",
    heights: { house: 8, apartments: 40, big: 30, other: 16, pier: 11, max: 460 },
    // Streets here are stacked: keep the upper level, plus lower streets with nothing above them.
    stacked: true,
    lake: { name: "Lake Michigan", wet: "east" },
    elevated: (t) => t.railway === "subway" && Number(t.layer) > 0,
    streetCorners: true,
    marks: [["Cloud Gate", 41.88268, -87.62331], ["Centennial Wheel", 41.89175, -87.60745]],
    vendors: [
      ["garage", 41.8755, -87.6290], ["cab", 41.8838, -87.6290], ["cab", 41.8905, -87.6290],
      ["food", 41.8820, -87.6248], ["food", 41.8900, -87.6200], ["food", 41.8780, -87.6360], ["food", 41.8915, -87.6340], ["food", 41.8850, -87.6170],
      ["market", 41.8858, -87.6400], ["market", 41.8925, -87.6380], ["market", 41.8765, -87.6330],
      ["mill", 41.8775, -87.6410], ["ops", 41.8860, -87.6220], ["race", 41.8765, -87.6190], ["parcel", 41.8800, -87.6270], ["tow", 41.8935, -87.6170],
    ],
    circuit: [[41.8868, -87.6320], [41.8875, -87.6245], [41.8780, -87.6243], [41.8760, -87.6294], [41.8780, -87.6337], [41.8835, -87.6337]],
    spots: [[-900, -100], [-600, -500], [-300, -900], [250, -700], [700, -900], [330, 300], [-400, 500], [-800, 700], [600, 500], [0, 0], [750, -300], [-200, -300]],
  },
  frayser: {
    out: "frayser.json",
    origin: [-89.999, 35.2095],
    corners: [[35.2215, -90.0255], [35.1995, -89.9715]],
    start: [0, 0],
    kinds: ["glass", "brick", "house", "tower", "dome", "court"],
    kindOf: () => -1,
    walk: () => false,
    service: (t) => !["driveway", "parking_aisle", "drive-through"].includes(t.service),
    heights: { house: 3.6, apartments: 7, big: 7, other: 4.6, smallIsHouse: 260 },
    // The apartments here get a made-up name and look in the game.
    court: { name: "Bluff Lantern Court", box: [35.2026, -89.9800, 35.2050, -89.9768], types: ["apartments", "yes"] },
    // The map lists few places and almost no trees or lamps here, so add homes, street corners, trees and lamps.
    fill: { treeChance: 0.75, woodEvery: 15, lampEvery: 55 },
    vendors: [
      ["garage", 35.2062, -89.9768], ["cab", 35.2168, -89.9950], ["cab", 35.2050, -90.0080],
      ["food", 35.2172, -90.0030], ["food", 35.2085, -89.9945], ["food", 35.2040, -89.9800], ["food", 35.2150, -90.0190], ["food", 35.2175, -89.9775],
      ["market", 35.2110, -90.0030], ["market", 35.2120, -89.9800], ["market", 35.2060, -90.0200],
      ["mill", 35.2020, -90.0120], ["ops", 35.2180, -89.9880], ["race", 35.2178, -90.0100], ["parcel", 35.2090, -89.9860], ["tow", 35.2020, -89.9890],
    ],
    circuit: [[35.2175, -90.0180], [35.2175, -89.9950], [35.2175, -89.9770], [35.2040, -89.9765], [35.2030, -89.9950], [35.2060, -90.0100]],
    spots: [[-1500, -700], [-400, -850], [450, -800], [1700, -850], [1900, 300], [300, 400], [-700, 450], [-1700, 400], [900, 100], [-100, -100], [1200, 700], [-1100, -100]],
  },
};
