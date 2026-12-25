"use strict";

const mapCatalog = [
  { id: "neon-yard", name: "Neon Yard", color: "#c7f34a", obstacles: [
    { x: 194, y: 150, w: 145, h: 58, color: "#d95d4d" }, { x: 611, y: 128, w: 144, h: 64, color: "#d0a34a" },
    { x: 408, y: 91, w: 143, h: 47, color: "#8dba54" }, { x: 410, y: 404, w: 144, h: 53, color: "#558ba0" },
    { x: 185, y: 336, w: 150, h: 61, color: "#d6a748" }, { x: 622, y: 336, w: 146, h: 62, color: "#a7659c" },
    { x: 60, y: 237, w: 90, h: 56, color: "#609a70" }, { x: 810, y: 239, w: 91, h: 57, color: "#d7654d" }
  ] },
  { id: "rooftop-run", name: "Rooftop Run", color: "#54d8f0", obstacles: [
    { x: 145, y: 96, w: 175, h: 64, color: "#5b8797" }, { x: 637, y: 96, w: 175, h: 64, color: "#b87656" },
    { x: 392, y: 170, w: 176, h: 53, color: "#7779a9" }, { x: 186, y: 305, w: 170, h: 62, color: "#d0a34a" },
    { x: 604, y: 305, w: 170, h: 62, color: "#628d66" }, { x: 396, y: 390, w: 168, h: 56, color: "#bb647e" }
  ] },
  { id: "paintworks", name: "Paintworks", color: "#ff7652", obstacles: [
    { x: 120, y: 125, w: 102, h: 90, color: "#d95d4d" }, { x: 325, y: 80, w: 110, h: 98, color: "#d0a34a" },
    { x: 536, y: 80, w: 110, h: 98, color: "#8dba54" }, { x: 738, y: 125, w: 102, h: 90, color: "#a7659c" },
    { x: 120, y: 325, w: 102, h: 90, color: "#558ba0" }, { x: 325, y: 360, w: 110, h: 98, color: "#a7659c" },
    { x: 536, y: 360, w: 110, h: 98, color: "#d95d4d" }, { x: 738, y: 325, w: 102, h: 90, color: "#609a70" }
  ] },
  { id: "split-rail", name: "Split Rail", color: "#cfaa63", obstacles: [
    { x: 130, y: 110, w: 270, h: 48, color: "#d0a34a" }, { x: 560, y: 382, w: 270, h: 48, color: "#5b8797" },
    { x: 130, y: 382, w: 218, h: 48, color: "#a7659c" }, { x: 612, y: 110, w: 218, h: 48, color: "#8dba54" },
    { x: 426, y: 178, w: 108, h: 72, color: "#d95d4d" }, { x: 426, y: 302, w: 108, h: 72, color: "#609a70" }
  ] },
  { id: "waterfront", name: "Waterfront", color: "#62b7cc", obstacles: [
    { x: 154, y: 101, w: 136, h: 102, color: "#558ba0" }, { x: 670, y: 101, w: 136, h: 102, color: "#d0a34a" },
    { x: 385, y: 90, w: 190, h: 45, color: "#628d66" }, { x: 384, y: 405, w: 192, h: 44, color: "#b87656" },
    { x: 152, y: 336, w: 142, h: 99, color: "#a7659c" }, { x: 667, y: 336, w: 142, h: 99, color: "#d95d4d" },
    { x: 412, y: 215, w: 136, h: 108, color: "#498f98" }
  ] },
  { id: "cinderblock", name: "Cinderblock", color: "#9fa6a1", obstacles: [
    { x: 120, y: 95, w: 86, h: 70, color: "#d0a34a" }, { x: 283, y: 210, w: 94, h: 66, color: "#aa7670" },
    { x: 465, y: 95, w: 86, h: 70, color: "#609a70" }, { x: 650, y: 210, w: 94, h: 66, color: "#558ba0" },
    { x: 825, y: 95, w: 86, h: 70, color: "#a7659c" }, { x: 120, y: 367, w: 86, h: 70, color: "#558ba0" },
    { x: 465, y: 367, w: 86, h: 70, color: "#d95d4d" }, { x: 825, y: 367, w: 86, h: 70, color: "#d0a34a" }
  ] },
  { id: "overgrowth", name: "Overgrowth", color: "#84c36b", obstacles: [
    { x: 131, y: 123, w: 165, h: 53, color: "#658b50" }, { x: 665, y: 123, w: 165, h: 53, color: "#71944e" },
    { x: 371, y: 150, w: 218, h: 53, color: "#936f49" }, { x: 187, y: 329, w: 163, h: 53, color: "#687d49" },
    { x: 611, y: 329, w: 163, h: 53, color: "#8d784d" }, { x: 392, y: 366, w: 176, h: 55, color: "#597f53" },
    { x: 451, y: 236, w: 58, h: 67, color: "#a7784d" }
  ] },
  { id: "skyline", name: "Skyline", color: "#a68df2", obstacles: [
    { x: 94, y: 97, w: 182, h: 70, color: "#8b80ae" }, { x: 684, y: 97, w: 182, h: 70, color: "#59899c" },
    { x: 360, y: 83, w: 240, h: 55, color: "#a97886" }, { x: 123, y: 354, w: 200, h: 62, color: "#6f8b66" },
    { x: 637, y: 354, w: 200, h: 62, color: "#9d8251" }, { x: 394, y: 385, w: 170, h: 50, color: "#587d9e" },
    { x: 225, y: 223, w: 100, h: 57, color: "#cf755d" }, { x: 635, y: 223, w: 100, h: 57, color: "#8476bd" }
  ] }
];

if (typeof window !== "undefined") window.VELOCITY_MAPS = mapCatalog;
if (typeof module !== "undefined") module.exports = mapCatalog;
