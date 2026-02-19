/**
 * generate-manifest.js
 *
 * Scans the Photoroom results-all directory, copies images into
 * public/images/{handle}/, and generates an images.json manifest.
 *
 * Usage: node generate-manifest.js
 */

const fs = require('fs');
const path = require('path');

// Configuration
const SOURCE_DIR = path.resolve(__dirname, '..', 'rsrv', 'photoroom-test', 'results-all');
const OUTPUT_DIR = path.resolve(__dirname, 'public', 'images');
const MANIFEST_PATH = path.resolve(__dirname, 'public', 'images.json');

// Valid image extensions
const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

// Skip list (non-product folders or test data)
const SKIP_FOLDERS = new Set(['_progress.json']);

/**
 * Convert a product handle to title case
 * e.g. "hellstar-fire-orange-hoodie" -> "Hellstar Fire Orange Hoodie"
 */
function handleToTitle(handle) {
  return handle
    .split('-')
    .map(word => {
      if (word.length === 0) return '';
      // Keep brand abbreviations uppercase
      const upperWords = ['sp5der', 'lv', 'ny', 'og', 'vds', 'ngo'];
      if (upperWords.includes(word.toLowerCase())) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ')
    .trim();
}

/**
 * Copy a file from src to dest, creating directories as needed
 */
function copyFile(src, dest) {
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  fs.copyFileSync(src, dest);
}

/**
 * Get all image files from a directory
 */
function getImages(dirPath) {
  if (!fs.existsSync(dirPath) || !fs.statSync(dirPath).isDirectory()) {
    return [];
  }

  return fs.readdirSync(dirPath)
    .filter(file => {
      const ext = path.extname(file).toLowerCase();
      return IMAGE_EXTENSIONS.has(ext);
    })
    .sort((a, b) => {
      // Sort by numeric suffix if present (e.g., handle-1.png, handle-2.png)
      const numA = parseInt(a.match(/-(\d+)\.\w+$/)?.[1] || '0');
      const numB = parseInt(b.match(/-(\d+)\.\w+$/)?.[1] || '0');
      return numA - numB;
    });
}

async function main() {
  console.log('=== Anchor Image Share - Manifest Generator ===\n');
  console.log(`Source: ${SOURCE_DIR}`);
  console.log(`Output: ${OUTPUT_DIR}`);
  console.log(`Manifest: ${MANIFEST_PATH}\n`);

  // Validate source directory
  if (!fs.existsSync(SOURCE_DIR)) {
    console.error(`ERROR: Source directory not found: ${SOURCE_DIR}`);
    process.exit(1);
  }

  // Clean and create output directory
  if (fs.existsSync(OUTPUT_DIR)) {
    fs.rmSync(OUTPUT_DIR, { recursive: true });
    console.log('Cleaned existing output directory.');
  }
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  // Ensure public directory exists for manifest
  const publicDir = path.dirname(MANIFEST_PATH);
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  // Scan source directory
  const entries = fs.readdirSync(SOURCE_DIR).sort();
  const manifest = [];
  let totalImages = 0;
  let totalSize = 0;

  for (const entry of entries) {
    // Skip non-directories and skip list items
    if (SKIP_FOLDERS.has(entry)) continue;

    const entryPath = path.join(SOURCE_DIR, entry);
    if (!fs.statSync(entryPath).isDirectory()) continue;

    const images = getImages(entryPath);
    if (images.length === 0) continue;

    const handle = entry;
    const title = handleToTitle(handle);
    const destDir = path.join(OUTPUT_DIR, handle);

    // Copy images
    const imageFilenames = [];
    for (const img of images) {
      const src = path.join(entryPath, img);
      const dest = path.join(destDir, img);
      copyFile(src, dest);

      const stats = fs.statSync(src);
      totalSize += stats.size;
      imageFilenames.push(img);
    }

    manifest.push({
      handle,
      title,
      images: imageFilenames
    });

    totalImages += images.length;
    console.log(`  ${handle}/ -> ${images.length} image(s)`);
  }

  // Write manifest
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf-8');

  const sizeMB = (totalSize / (1024 * 1024)).toFixed(1);

  console.log('\n=== Summary ===');
  console.log(`Products: ${manifest.length}`);
  console.log(`Images:   ${totalImages}`);
  console.log(`Size:     ${sizeMB} MB`);
  console.log(`Manifest: ${MANIFEST_PATH}`);
  console.log('\nDone!');
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
