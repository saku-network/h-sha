const cssVar = (name) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const hexToNumber = (hex) => parseInt(hex.replace("#", ""), 16);

particlesJS.load("particles-container", "assets/json/config/particles.json");

VANTA.FOG({
  el: "#vanta-fog-container",
  mouseControls: true,
  touchControls: true,
  gyroControls: false,
  minHeight: 200,
  minWidth: 200,
  highlightColor: hexToNumber(cssVar("--accent")),
  midtoneColor: hexToNumber(cssVar("--bg-2")),
  lowlightColor: hexToNumber(cssVar("--bg-5")),
  baseColor: hexToNumber(cssVar("--bg")),
  blurFactor: 0.9,
  speed: 1,
});
