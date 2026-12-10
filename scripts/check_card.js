const sharp = require('sharp');

async function checkCardPng(filePath) {
  const { data, info } = await sharp(filePath).raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const isStory = height > 1500;
  const startY = isStory ? 250 : 72;
  const endY = isStory ? height - 250 : height - 72;

  let maxEmptyRun = 0;
  let currentRun = 0;

  for (let y = startY; y < endY; y++) {
    let rowHasContent = false;
    for (let x = 72; x < width - 72; x += 4) {
      const idx = (y * width + x) * channels;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      // Background is #14181c (20, 24, 28)
      if (Math.abs(r - 20) > 8 || Math.abs(g - 24) > 8 || Math.abs(b - 28) > 8) {
        rowHasContent = true;
        break;
      }
    }
    if (rowHasContent) {
      currentRun = 0;
    } else {
      currentRun++;
      if (currentRun > maxEmptyRun) maxEmptyRun = currentRun;
    }
  }

  if (maxEmptyRun > 80) {
    throw new Error(`${filePath}: empty horizontal band of ${maxEmptyRun}px (> 80px limit)`);
  }
  return { filePath, width, height, maxEmptyRun };
}

if (require.main === module) {
  const files = process.argv.slice(2);
  if (!files.length) {
    console.error('Usage: node scripts/check_card.js <png1> [png2...]');
    process.exit(1);
  }
  Promise.all(files.map(checkCardPng))
    .then(results => {
      results.forEach(r => console.log(`PASS ${r.filePath} (${r.width}x${r.height}, maxEmptyRun=${r.maxEmptyRun}px)`));
    })
    .catch(err => {
      console.error('FAIL:', err.message);
      process.exit(1);
    });
}

module.exports = { checkCardPng };
