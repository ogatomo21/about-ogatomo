const MIN_CONTRAST = 3;

function luminance([red, green, blue]) {
  const linear = (channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

export function needsWhiteIconBackground(pixels, background) {
  const card = luminance(background);
  let visible = 0;
  let onCard = 0;
  let onWhite = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    const alpha = pixels[index + 3] / 255;
    // Ignore transparent padding and faint antialiased edges.
    if (alpha < 0.5) continue;
    visible++;

    const rgb = [pixels[index], pixels[index + 1], pixels[index + 2]];
    const cardPixel = luminance(rgb.map((channel, i) => channel * alpha + background[i] * (1 - alpha)));
    const whitePixel = luminance(rgb.map((channel) => channel * alpha + 255 * (1 - alpha)));
    if ((Math.max(cardPixel, card) + 0.05) / (Math.min(cardPixel, card) + 0.05) >= MIN_CONTRAST) onCard++;
    if (1.05 / (whitePixel + 0.05) >= MIN_CONTRAST) onWhite++;
  }
  return onCard * 2 < visible && onWhite > onCard;
}
