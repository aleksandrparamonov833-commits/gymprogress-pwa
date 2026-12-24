import { readFileSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
const xml = readFileSync(
  process.argv[2] + "/ic_launcher_foreground.xml",
  "utf8",
).replaceAll("android:", "");
const attr = (s, k) => s.match(new RegExp(k + '="([^"]+)"'))?.[1];
let svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="180 180 720 720"><radialGradient id="bg" gradientUnits="userSpaceOnUse" cx="498" cy="362" r="555"><stop stop-color="#1E1E24"/><stop offset=".7" stop-color="#151519"/><stop offset="1" stop-color="#121214"/></radialGradient><rect width="1080" height="1080" fill="url(#bg)"/>';
for (const [p] of xml.matchAll(/<path\b[^>]*?(?:\/>|>[\s\S]*?<\/path>)/g)) {
  const id = attr(p, "name");
  let fill = attr(p, "fillColor");
  if (p.includes("<gradient")) {
    svg +=
      '<linearGradient id="' +
      id +
      '" gradientUnits="userSpaceOnUse" ' +
      ["startX", "startY", "endX", "endY"]
        .map((k, i) => ["x1", "y1", "x2", "y2"][i] + '="' + attr(p, k) + '"')
        .join(" ") +
      ">";
    for (const [s] of p.matchAll(/<item[^>]+>/g))
      svg +=
        '<stop offset="' +
        attr(s, "offset") +
        '" stop-color="' +
        attr(s, "color") +
        '"/>';
    svg += "</linearGradient>";
    fill = "url(#" + id + ")";
  }
  svg +=
    '<path fill-rule="evenodd" d="' +
    attr(p, "pathData") +
    '" fill="' +
    (fill === "#65000000" ? "#00000065" : fill) +
    '" stroke="' +
    (attr(p, "strokeColor") || "none") +
    '" stroke-width="' +
    (attr(p, "strokeWidth") || 0) +
    '"/>';
}
for (const size of [180, 192, 512])
  writeFileSync(
    "public/" + (size === 180 ? "apple-touch-icon" : size) + ".png",
    new Resvg(svg + "</svg>", { fitTo: { mode: "width", value: size } })
      .render()
      .asPng(),
  );
